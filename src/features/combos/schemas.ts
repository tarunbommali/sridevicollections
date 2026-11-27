import { z } from "zod";

export const comboComponentInputSchema = z.object({
  componentVariantId: z.string().uuid(),
  quantityRequired: z.coerce.number().int().positive().max(999),
});

export const putComboComponentsSchema = z.object({
  components: z.array(comboComponentInputSchema).min(1).max(50),
});

export type ComboComponentInput = z.infer<typeof comboComponentInputSchema>;
