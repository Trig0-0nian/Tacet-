import type { Metadata } from "next";
import ListenFlow from "@/components/listen-flow";

export const metadata: Metadata = {
  title: "Add your room",
  description: "Listen to the room you're in for twelve seconds and add it to the atlas.",
};

export default function ListenPage() {
  return <ListenFlow />;
}
