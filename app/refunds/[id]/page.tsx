import { redirect } from "next/navigation";

export default function RefundDetailRedirect({ params }: { params: { id: string } }) {
  redirect(`/orders/${params.id}`);
}
