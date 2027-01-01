"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ExportCountsButton({ counts }: { counts: Record<string, number> }) {
  const exportCsv = () => {
    const headers = Object.keys(counts).join(",");
    const values = Object.values(counts).join(",");
    const csv = `${headers}\n${values}\n`;
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cel-platform-counts.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Button type="button" variant="secondary" size="sm" onClick={exportCsv}>
      <Download aria-hidden="true" /> Export counts CSV
    </Button>
  );
}
