"use client";

import { AreaPage } from "@/components/AreaPage";
import { NotifyCard } from "@/components/NotifyCard";

export default function PersonalPage() {
  return (
    <>
      <AreaPage area="personal" title="Personal" sub="Casa, familia y lo que no cabe en otro lado" />
      <div style={{ marginTop: 16, maxWidth: 560 }}>
        <NotifyCard />
      </div>
    </>
  );
}
