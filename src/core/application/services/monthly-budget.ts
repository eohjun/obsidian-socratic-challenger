import { getModelConfig } from 'obsidian-llm-shared';
import type { AISettings } from '../../../types';

// All dialogue providers share a single local calendar-month estimate.
export class MonthlyBudget {
  constructor(private ai: AISettings, private save: () => Promise<void>) {}

  static current(ai: AISettings): NonNullable<AISettings['monthlyUsage']> {
    const now = new Date();
    const month = `${now.getFullYear()}-${now.getMonth() + 1}`;
    return ai.monthlyUsage?.month === month ? ai.monthlyUsage : { month, spend: 0 };
  }

  check(model: string): string | undefined {
    if (!this.ai.budgetLimit) return;
    if (!getModelConfig(model)) return 'Unknown model price. Choose a priced model or disable the budget.';
    if (MonthlyBudget.current(this.ai).spend >= this.ai.budgetLimit) return 'Monthly budget exceeded.';
  }

  async record(cost?: number): Promise<void> {
    const usage = MonthlyBudget.current(this.ai);
    if (cost === undefined) usage.incomplete = true;
    else usage.spend += cost;
    this.ai.monthlyUsage = usage;
    await this.save();
  }
}
