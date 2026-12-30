import { Visit } from "@/features/Visit";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return <Visit slug={(await params).slug} />;
}
