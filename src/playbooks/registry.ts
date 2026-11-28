import { playbookSchema, type Playbook } from "@/lib/schemas/case";
import { insuranceClaimReview } from "@/playbooks/insurance-claim-review";
import { medicalBillingDenial } from "@/playbooks/medical-billing-denial";
import { publicBenefitsScreening } from "@/playbooks/public-benefits-screening";

const parsed = [medicalBillingDenial, insuranceClaimReview, publicBenefitsScreening].map((playbook) =>
  playbookSchema.parse(playbook),
);

export const playbookList: Playbook[] = parsed;

export const playbooks: Record<string, Playbook> = Object.fromEntries(
  parsed.map((playbook) => [playbook.id, playbook]),
);

export function getPlaybook(id: string): Playbook | undefined {
  return playbooks[id];
}
