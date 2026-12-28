import { redirect } from "next/navigation";

export default function IssuerIndexRedirect() {
  redirect("/issuer/dashboard");
}
