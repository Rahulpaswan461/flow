import type { Metadata } from "next";
import { SharedViewer } from "@/components/viewer/SharedViewer";

export const metadata: Metadata = { title: "Shared diagram — Flow" };

/** `/v#data=…` opens the diagram carried in the link (as produced by the MCP server). */
export default function SharedPage() {
  return <SharedViewer />;
}
