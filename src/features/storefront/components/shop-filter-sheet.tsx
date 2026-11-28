"use client";

import { useState } from "react";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { FilterBottomSheet } from "@/components/shared/filter-bottom-sheet";
import {
  applyShopFilters,
  countShopFilters,
  selectedShopFilterGroups,
  shopFilterGroups,
  type ShopFilterGroup,
  type ShopFilters,
} from "../shop-filters";
import { ShopFilterOptions, type ShopFilterCategory } from "./shop-filter-controls";

export function ShopFilterSheet({ applied, categories, onApply }: {
  applied: ShopFilters;
  categories: ShopFilterCategory[];
  onApply: (filters: ShopFilters, replace: boolean) => void;
}) {
  const { shopFilters: copy } = getDictionary(useLocale());
  const [draft, setDraft] = useState(applied);
  const [section, setSection] = useState<ShopFilterGroup>("sort");
  const count = countShopFilters(applied);
  const draftCount = countShopFilters(draft);
  const selectedGroups = selectedShopFilterGroups(draft);

  return (
    <FilterBottomSheet
      title={copy.title}
      triggerLabel={count ? copy.active.replace("{count}", String(count)) : copy.title}
      clearLabel={copy.clear}
      closeLabel={copy.close}
      applyLabel={copy.apply}
      filterGroupsLabel={copy.filterGroups}
      hasSelectionLabel={copy.hasSelection}
      selectedCountLabel={copy.selectedCount.replace("{count}", String(draftCount))}
      activeCount={count}
      draftCount={draftCount}
      sections={shopFilterGroups.map((group) => ({
        id: group,
        label: copy.sections[group],
        hasSelection: selectedGroups[group],
      }))}
      activeSection={section}
      onSectionChange={setSection}
      onOpen={() => {
        setDraft(applied);
        setSection("sort");
      }}
      onClear={() => setDraft({})}
      onApply={(replace) => onApply(draft, replace)}
      hasChanges={() => applyShopFilters("", draft) !== applyShopFilters("", applied)}
    >
      <ShopFilterOptions group={section} filters={draft} categories={categories} onChange={setDraft} inSheet />
    </FilterBottomSheet>
  );
}
