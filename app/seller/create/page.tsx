import { redirect } from "next/navigation";

export default function SellerCreateRedirect() {
  redirect("/seller/products/new");
}
