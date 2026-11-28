"use client";

import { useContext } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDictionary, useLocale } from "@/components/shared/language-switcher";
import { ShareControl } from "@/components/shared/share-control";
import { buildWebsiteShare, type WebsiteShareSource } from "../website-share";
import { WebsiteShareOfferContext } from "./website-share-offer-provider";

export function WebsiteShareButton({ source = "website" }: { source?: WebsiteShareSource }) {
  const locale = useLocale();
  const { websiteShare: copy } = getDictionary(locale);
  const offer = useContext(WebsiteShareOfferContext);
  const standard = buildWebsiteShare(locale, source, null);
  const promotion = offer ? buildWebsiteShare(locale, source, offer) : standard;
  const getData = () => offer && Date.parse(offer.ends_at) > Date.now() ? promotion : standard;

  return <ShareControl label={copy.label} getData={getData}>{(share) =>
    source === "website" ? (
      <button type="button" aria-label={copy.label} onClick={share}
        className="grid size-11 shrink-0 place-items-center rounded-md text-primary focus-visible:outline-2 focus-visible:outline-primary md:hover:text-primary-hover">
        <Share2 aria-hidden="true" className="size-[22px] md:size-4" />
      </button>
    ) : (
      <Button type="button" variant="outline" onClick={share}>
        <Share2 aria-hidden="true" />{copy.withFriends}
      </Button>
    )
  }</ShareControl>;
}
