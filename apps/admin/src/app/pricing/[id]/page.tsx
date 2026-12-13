"use client";
import { useParams } from "next/navigation";
import { PriceEditorScreen } from "../../../components/catalog";
export default function EditPricePage() {
  const params = useParams<{ id: string }>();
  return <PriceEditorScreen productId={params.id} />;
}
