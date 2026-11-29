import type { GmailLabel } from '@/services/gmail/labels';
import { categoryFromLabelName, labelNameFor, type TriageCategory } from './categories';

export type LabelIndex = ReadonlyMap<string, TriageCategory>;

export type LabelRef = Pick<GmailLabel, 'id' | 'name'>;

export type LabelSource = {
  listLabels(): Promise<LabelRef[]>;
  createLabel(name: string): Promise<LabelRef>;
  batchModifyMessages(ids: string[], addLabels: string[], removeLabels: string[]): Promise<void>;
};

export type LabelAssignment = { added: string; removed: string[] };

export type LabelService = {
  load(): Promise<LabelIndex>;
  assign(ids: string[], category: TriageCategory): Promise<LabelAssignment>;
  reset(): void;
};

const findId = (index: Map<string, TriageCategory>, category: TriageCategory): string | undefined => {
  for (const [id, known] of index) {
    if (known === category) return id;
  }
  return undefined;
};

const toIndex = (labels: LabelRef[]): Map<string, TriageCategory> => {
  const index = new Map<string, TriageCategory>();
  for (const { id, name } of labels) {
    const category = categoryFromLabelName(name);
    if (category) index.set(id, category);
  }
  return index;
};

export const createLabelService = (
  getMethods: () => Promise<LabelSource>,
  onChange: (index: LabelIndex) => void
): LabelService => {
  let index: Map<string, TriageCategory> | null = null;
  let loading: Promise<Map<string, TriageCategory>> | null = null;

  const refresh = async (methods: LabelSource): Promise<Map<string, TriageCategory>> => {
    index = toIndex(await methods.listLabels());
    onChange(new Map(index));
    return index;
  };

  const ensure = (methods: LabelSource): Promise<Map<string, TriageCategory>> => {
    if (index) return Promise.resolve(index);
    loading ??= refresh(methods).finally(() => {
      loading = null;
    });
    return loading;
  };

  const idFor = async (
    methods: LabelSource,
    known: Map<string, TriageCategory>,
    category: TriageCategory
  ): Promise<string> => {
    const existing = findId(known, category);
    if (existing) return existing;

    try {
      const label = await methods.createLabel(labelNameFor(category));
      known.set(label.id, category);
      return label.id;
    } catch (error) {
      const refreshed = findId(await refresh(methods), category);
      if (refreshed) return refreshed;
      throw error;
    }
  };

  const invalidate = (): void => {
    index = null;
    loading = null;
  };

  return {
    async load() {
      return ensure(await getMethods());
    },

    async assign(ids, category) {
      const methods = await getMethods();
      const known = await ensure(methods);
      const added = await idFor(methods, known, category);
      const removed = [...known.keys()].filter((id) => id !== added);

      try {
        await methods.batchModifyMessages(ids, [added], removed);
      } catch (error) {
        invalidate();
        throw error;
      }

      onChange(new Map(known));
      return { added, removed };
    },

    reset() {
      invalidate();
      onChange(new Map());
    },
  };
};
