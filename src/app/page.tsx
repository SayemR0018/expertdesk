import { Docket } from "@/components/workbench/docket";

export default function HomePage() {
  const demo = process.env.MOCK_AI === "1" || process.env.NEXT_PUBLIC_DEMO === "1";
  return <Docket demo={demo} />;
}
