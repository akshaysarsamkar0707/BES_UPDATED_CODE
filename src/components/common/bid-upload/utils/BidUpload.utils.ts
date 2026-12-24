import { Upload, Search, Users, Network, ChartColumn } from "@/constants/Icons";

export const STEPS = ["Tender Analysis", "Bid Analysis", "PQ Scrutiny", "Closing"].map((label) => ({ label }));

export const HELP = [
  {
    title: "Upload Tender",
    description: "Upload the tender document to start the evaluation process.",
    icon: Upload,
    tone: "info-blue",
  },
  {
    title: "Analyze Tender",
    description: "AI reads and analyzes the complete tender document.",
    icon: Search,
    tone: "info-pink",
  },
  {
    title: "Upload Bid Documents",
    description:
      "Upload one or multiple bid submissions, individually or in bulk.",
    icon: Users,
    tone: "info-green",
  },
  {
    title: "Map Criteria & Documents",
    description:
      "Map the evaluation criteria from the Tender document to bid submissions.",
    icon: Network,
    tone: "info-purple",
  },
  {
    title: "Compare Bids",
    description:
      "Compare all bids based on verified document mapping and technical criteria.",
    icon: ChartColumn,
    tone: "info-teal",
  },
];
