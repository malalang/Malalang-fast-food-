import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, type DocumentReference } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();
const db = getFirestore();
const REGION = "africa-south1";

type RecipeLine = { itemId: string; quantity: number; unit: string };

export const recordSale = onCall({ region: REGION, maxInstances: 20 }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in before recording a sale.");

  const productId = typeof request.data?.productId === "string" ? request.data.productId : "";
  const quantity = request.data?.quantity;
  const requestId = typeof request.data?.requestId === "string" ? request.data.requestId : "";
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(requestId)) {
    throw new HttpsError("invalid-argument", "A valid sale request ID is required.");
  }
  if (!/^[a-z0-9-]{2,48}$/.test(productId)) {
    throw new HttpsError("invalid-argument", "Choose a valid menu product.");
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    throw new HttpsError("invalid-argument", "Quantity must be between 1 and 500.");
  }

  const saleRef = db.collection("sales").doc(requestId);
  const userRef = db.collection("users").doc(uid);
  const productRef = db.collection("products").doc(productId);

  return db.runTransaction(async (transaction) => {
    const existingSale = await transaction.get(saleRef);
    if (existingSale.exists) {
      if (existingSale.data()?.createdBy !== uid) {
        throw new HttpsError("already-exists", "This sale request ID has already been used.");
      }
      return { saleId: saleRef.id, alreadyRecorded: true };
    }

    const [userSnapshot, productSnapshot] = await Promise.all([
      transaction.get(userRef),
      transaction.get(productRef),
    ]);
    const role = userSnapshot.data()?.role;
    if (role !== "admin" && role !== "staff") {
      throw new HttpsError("permission-denied", "Your account is not authorised to record sales.");
    }
    if (!productSnapshot.exists || productSnapshot.data()?.isActive !== true) {
      throw new HttpsError("failed-precondition", "This menu item is no longer available.");
    }

    const product = productSnapshot.data()!;
    const recipe = Array.isArray(product.recipeItems) ? product.recipeItems as RecipeLine[] : [];
    const requirements = new Map<string, { quantity: number; unit: string }>();
    for (const line of recipe) {
      if (
        !line || typeof line.itemId !== "string" ||
        typeof line.unit !== "string" ||
        typeof line.quantity !== "number" ||
        !Number.isFinite(line.quantity) || line.quantity < 0
      ) {
        throw new HttpsError("failed-precondition", "The product recipe contains an invalid item quantity.");
      }
      if (line.quantity === 0) continue;
      const previous = requirements.get(line.itemId);
      if (previous && previous.unit !== line.unit) {
        throw new HttpsError("failed-precondition", "The product recipe uses inconsistent units for one item.");
      }
      requirements.set(line.itemId, {
        quantity: (previous?.quantity ?? 0) + line.quantity * quantity,
        unit: line.unit,
      });
    }

    const itemRefs = [...requirements.keys()].map((id) => db.collection("costItems").doc(id));
    const itemSnapshots = await Promise.all(itemRefs.map((ref) => transaction.get(ref)));
    const deductions: Array<{
      ref: DocumentReference;
      id: string;
      name: string;
      unit: string;
      before: number;
      after: number;
      used: number;
      unitCostCents: number;
      totalCostCents: number;
    }> = [];

    let recipeUnitCostCents = 0;
    for (let index = 0; index < itemSnapshots.length; index += 1) {
      const snapshot = itemSnapshots[index];
      const ref = itemRefs[index];
      const requirement = requirements.get(ref.id)!;
      if (!snapshot.exists) {
        throw new HttpsError("failed-precondition", `Recipe item "${ref.id}" no longer exists.`);
      }
      const item = snapshot.data()!;
      if (item.purchaseUnit !== requirement.unit) {
        throw new HttpsError("failed-precondition", `The recipe unit for ${item.name} no longer matches its stock unit.`);
      }
      const packQuantity = Number(item.purchaseQuantity);
      const packPriceCents = Number(item.purchasePriceCents);
      const before = Number(item.onHandQuantity ?? 0);
      if (!(packQuantity > 0) || !Number.isFinite(packPriceCents) || !Number.isFinite(before)) {
        throw new HttpsError("failed-precondition", `Stock data for ${item.name} is invalid. Ask an administrator to correct it.`);
      }
      const used = requirement.quantity;
      const after = Math.round((before - used) * 1_000_000) / 1_000_000;
      if (after < -0.000001) {
        throw new HttpsError("failed-precondition", `Not enough ${item.name} in stock. Required: ${used} ${requirement.unit}; available: ${before} ${requirement.unit}.`);
      }
      const unitCostCents = packPriceCents / packQuantity;
      const totalCostCents = Math.round(unitCostCents * used);
      recipeUnitCostCents += unitCostCents * requirement.quantity / quantity;
      deductions.push({
        ref, id: ref.id, name: String(item.name), unit: requirement.unit,
        before, after: Math.max(0, after), used, unitCostCents,
        totalCostCents,
      });
    }

    const unitPriceCents = Number(product.sellingPriceCents);
    const unitCostCents = recipe.length > 0 ? Math.round(recipeUnitCostCents) : Number(product.unitCostCents);
    if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0 || !Number.isInteger(unitCostCents) || unitCostCents < 0) {
      throw new HttpsError("failed-precondition", "The product has invalid pricing. Ask an administrator to review it.");
    }
    const totalCents = unitPriceCents * quantity;
    const profitCents = (unitPriceCents - unitCostCents) * quantity;

    for (const deduction of deductions) {
      const movementRef = db.collection("stockMovements").doc(`${saleRef.id}_${deduction.id}`);
      transaction.update(deduction.ref, {
        onHandQuantity: deduction.after,
        updatedBy: uid,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(movementRef, {
        type: "sale_consumption",
        saleId: saleRef.id,
        itemId: deduction.id,
        itemName: deduction.name,
        quantityDelta: -deduction.used,
        quantityBefore: deduction.before,
        quantityAfter: deduction.after,
        unit: deduction.unit,
        unitCostCents: deduction.unitCostCents,
        totalCostCents: deduction.totalCostCents,
        createdBy: uid,
        serverCreatedAt: FieldValue.serverTimestamp(),
      });
    }

    transaction.create(saleRef, {
      productId,
      productName: String(product.name),
      quantity,
      unitPriceCents,
      unitCostCents,
      totalCents,
      profitCents,
      total: totalCents / 100,
      profit: profitCents / 100,
      createdBy: uid,
      createdAt: new Date().toISOString(),
      serverCreatedAt: FieldValue.serverTimestamp(),
      stockItemsDeducted: deductions.length,
    });

    return {
      saleId: saleRef.id,
      alreadyRecorded: false,
      stockItemsDeducted: deductions.length,
      totalCents,
      profitCents,
    };
  });
});
