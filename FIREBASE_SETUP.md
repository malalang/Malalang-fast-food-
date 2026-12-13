# Firebase setup — Malalang Fast Food

## 1. Enable Authentication

In Firebase Console → Authentication → Sign-in method, enable **Email/Password**.

Create staff/admin accounts from Firebase Console → Authentication → Users. Do not add public sign-up to the app.

## 2. Assign roles

After creating an account, copy its Authentication UID. In Firestore, create a document in the `users` collection whose document ID is exactly that UID:

```json
{
  "email": "person@example.com",
  "role": "admin"
}
```

Use `admin` for the business owner and `staff` for employees. Only an existing admin can create or change role documents under the supplied rules. For the first admin, create the user and role document manually in the Firebase Console.

## 3. Publish Firestore rules

Open Firestore Database → Rules, paste the contents of the repository's `firestore.rules`, and publish. These rules deny access by default. Staff can read their own sales; admins can read all sales and manage users and sales.

## 4. Create Firestore

Create the Firestore database in the Firebase Console. The app writes sales to the `sales` collection and reads role profiles from `users`.

The sales query sorts by `serverCreatedAt`. If Firebase Console requests a composite index, follow the generated link and create it.

## 5. Configure both Next.js apps

Copy each app's `.env.example` to `.env.local`, then run `pnpm install` and `pnpm dev`. Add the same `NEXT_PUBLIC_FIREBASE_*` values to both Vercel projects when deployed separately.

## Security notes

- Firebase web configuration is client-side configuration, not an admin credential.
- Never place a service-account JSON file or Admin SDK private key in either browser app.
- The first admin role is provisioned manually in Firebase Console.
- Review and test rules with the Firebase Emulator before using the system for live business operations.
