import type { Metadata } from "next";
import ExperienceList from "@/components/ExperienceList";
import MiniFooter from "@/components/MiniFooter";

export const metadata: Metadata = {
  title: "Experience · Harshavardhan Khamkar",
  description:
    "Work experience of Harshavardhan Khamkar: agentic AI and LLM systems at Wabi Sabi Tech Solutions, and enterprise cybersecurity at JSW Steel.",
};

export default function ExperiencePage() {
  return (
    <>
      <ExperienceList />
      <MiniFooter />
    </>
  );
}
