import { bucket99 } from "@ff/shared";
import type { EvaluateResultItem, UserContext } from "@ff/shared";

type FlagType = "boolean" | "string";

export type RuleRow = {
  id: string;
  type: "targeting" | "rollout";
  priority: number;
  targetingJson: any | null;
  rolloutPercentage: number | null;
  rolloutSeed: string | null;
  value: string;
};

export type FlagRow = {
  key: string;
  type: FlagType;
  defaultValue: string;
  enabled: boolean;
  rules: RuleRow[];
};

function parseValue(flagType: FlagType, raw: string): boolean | string | null {
  if (flagType === "string") return raw;
  if (flagType === "boolean") return raw === "true" ? true : raw === "false" ? false : null;
  return null;
}

function matchesTargeting(ruleJson: any, user: UserContext): boolean {
  if (!ruleJson || typeof ruleJson !== "object") return false;
  const { attribute, op, value } = ruleJson;
  if (typeof attribute !== "string" || op !== "eq") return false;
  return (user as any)[attribute] === value;
}

export function evaluateOne(flag: FlagRow, user: UserContext): EvaluateResultItem {
  const def = parseValue(flag.type, flag.defaultValue);
  if (def === null) return { value: null, reason: "invalid" };
  if (!flag.enabled) return { value: def, reason: "disabled" };

  const ordered = [...flag.rules].sort((a, b) => a.priority - b.priority);

  for (const rule of ordered) {
    if (rule.type !== "targeting") continue;
    if (matchesTargeting(rule.targetingJson, user)) {
      const v = parseValue(flag.type, rule.value);
      return v === null
        ? { value: def, reason: "invalid", ruleId: rule.id }
        : { value: v, reason: "targeting", ruleId: rule.id };
    }
  }

  const rollout = ordered.find((r) => r.type === "rollout");
  if (rollout?.rolloutPercentage != null && rollout.rolloutSeed) {
    const userId = typeof user.id === "string" ? user.id : "";
    if (userId) {
      const pct = Math.max(0, Math.min(100, rollout.rolloutPercentage));
      const b = bucket99(userId, flag.key, rollout.rolloutSeed);
      if (b < pct) {
        const v = parseValue(flag.type, rollout.value);
        return v === null
          ? { value: def, reason: "invalid", ruleId: rollout.id }
          : { value: v, reason: "rollout", ruleId: rollout.id };
      }
    }
  }

  return { value: def, reason: "default" };
}
