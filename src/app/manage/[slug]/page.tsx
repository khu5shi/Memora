import { Manage } from "@/features/Manage";
export default async function Management({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return <Manage slug={(await params).slug} />;
}
