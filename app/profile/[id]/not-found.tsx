import { NoPlan, Ways } from "@/components/shared-plan/no-plan";
import { SitePage } from "@/components/site/site-page";

export default function BrokenLink() {
  return (
    <SitePage>
      <NoPlan
        title={
          <>
            This link is cut off
            <span className="light">or was never a plan</span>
          </>
        }
      >
        <p>A plan’s link is long and can lose its end. Ask for it once more.</p>
        <Ways />
      </NoPlan>
    </SitePage>
  );
}
