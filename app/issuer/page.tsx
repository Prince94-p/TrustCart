import { redirect } from "next/navigation";

export default function IssuerRedirect() {
  redirect("/seller/credentials");
}
