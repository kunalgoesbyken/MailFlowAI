import type { LabelStore, MailWriter } from '@/services/mail/ports';
import type { LabelRef } from '@/services/mail/types';
import { categoryFromLabelName, labelNameFor, type TriageCategory } from './categories';

export type LabelIndex = ReadonlyMap<string, TriageCategory>;

export type LabelSource = {
  labels: Pick<LabelStore, 'list' | 'create'>;
  writer: Pick<MailWriter, 'modify'>;
};

type LabelAssignment = { added: string; removed: string[] };

export type LabelService = {
  load(): Promise<LabelIndex>;
  resolve(category: TriageCategory): Promise<LabelAssignment>;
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
  getSource: () => Promise<LabelSource>,
  onChange: (index: LabelIndex) => void
): LabelService => {
  let index: Map<string, TriageCategory> | null = null;
  let loading: Promise<Map<string, TriageCategory>> | null = null;

  const refresh = async (source: LabelSource): Promise<Map<string, TriageCategory>> => {
    index = toIndex(await source.labels.list());
    onChange(new Map(index));
    return index;
  };

  const ensure = (source: LabelSource): Promise<Map<string, TriageCategory>> => {
    if (index) return Promise.resolve(index);
    loading ??= refresh(source).finally(() => {
      loading = null;
    });
    return loading;
  };

  const idFor = async (
    source: LabelSource,
    known: Map<string, TriageCategory>,
    category: TriageCategory
  ): Promise<string> => {
    const existing = findId(known, category);
    if (existing) return existing;

    try {
      const label = await source.labels.create(labelNameFor(category));
      known.set(label.id, category);
      return label.id;
    } catch (error) {
      const refreshed = findId(await refresh(source), category);
      if (refreshed) return refreshed;
      throw error;
    }
  };

  const invalidate = (): void => {
    index = null;
    loading = null;
  };

  const resolveWith = async (
    source: LabelSource,
    category: TriageCategory
  ): Promise<LabelAssignment & { known: Map<string, TriageCategory> }> => {
    const known = await ensure(source);
    const existed = findId(known, category) !== undefined;
    const added = await idFor(source, known, category);
    if (!existed) onChange(new Map(known));
    return { added, removed: [...known.keys()].filter((id) => id !== added), known };
  };

  return {
    async load() {
      return ensure(await getSource());
    },

    async resolve(category) {
      const { added, removed } = await resolveWith(await getSource(), category);
      return { added, removed };
    },

    async assign(ids, category) {
      const source = await getSource();
      const { added, removed, known } = await resolveWith(source, category);

      try {
        const outcome = await source.writer.modify(ids, { add: [added], remove: removed });
        if (outcome.failed.length > 0) throw new Error('Could not apply the category label. Try again.');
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
