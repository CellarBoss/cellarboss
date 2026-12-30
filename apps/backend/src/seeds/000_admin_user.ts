import "dotenv/config";
import type { UntypedKysely } from "@schema/untyped.js";
import { auth } from "../utils/auth";

const ADMIN_EMAIL = "admin@cellarboss.org";
const ADMIN_PASSWORD = "adminpassword";
const ADMIN_NAME = "Admin";

export async function seed(db: UntypedKysely): Promise<void> {
  // Check if admin user already exists
  const existing = await db
    .selectFrom("user")
    .select("id")
    .where("email", "=", ADMIN_EMAIL)
    .executeTakeFirst();

  if (existing) {
    console.log(`Admin user already exists (${ADMIN_EMAIL}), skipping`);
    return;
  }

  // Create user via better-auth so the password is properly hashed. Public
  // sign-up is disabled, so use the admin endpoint: called on the server
  // without request headers, it doesn't need a session.
  await auth.api.createUser({
    body: {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      name: ADMIN_NAME,
      role: "admin",
    },
  });

  // Logs are often stored or shared, so never include the password here
  console.log(
    `Seeded admin user: ${ADMIN_EMAIL}. Change its default password straight away.`,
  );
}
