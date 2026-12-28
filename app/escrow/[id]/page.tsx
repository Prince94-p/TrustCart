import { redirect } from "next/navigation";

export default function EscrowDetailRedirect({ params }: { params: { id: string } }) {
  redirect(`/orders/${params.id}`);
}
