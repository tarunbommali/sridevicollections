export const storeInformationLinks = [
  { key: "about", href: "/about" },
  { key: "privacy", href: "/privacy" },
  { key: "terms", href: "/terms" },
  { key: "deliveryReturns", href: "/delivery-returns" },
] as const;

export type StoreInformationKey = (typeof storeInformationLinks)[number]["key"];

type PageCopy = {
  intro: string;
  sections: [id: string, title: string, body: string][];
  review?: string[];
};

export const storeInformation: Record<"en" | "te", Record<StoreInformationKey, PageCopy>> = {
  en: {
    about: {
      intro: "Sridevi Collections is a local shop in Govindapuram, Srikakulam, Andhra Pradesh 532218 for gifts, accessories, and everyday essentials. Browse jewellery, bags, home decor, gift items, and more in our catalogue.",
      sections: [
        ["browse-and-build-your-cart", "Browse and build your cart", "Search by name or browse by category. Choose a variant and quantity, then review prices and available offers in your cart."],
        ["order-through-whatsapp", "Order through WhatsApp", "When ordering is open, choose an available pickup or delivery option at checkout. Review and send the prepared WhatsApp message yourself. Wait for the store to confirm the items, final total, and pickup or delivery arrangements."],
      ],
    },
    privacy: {
      intro: "This draft explains how Sridevi Collections handles information when you browse and prepare a WhatsApp order request.",
      sections: [
        ["information-you-provide", "Information you provide", "Checkout uses your phone number, cart items and quantities, any coupon you enter, and your pickup or delivery choice. A delivery request also needs your address. Your name, landmark, and notes are optional."],
        ["how-the-information-is-used", "How the information is used", "The site checks your items, prices, discounts, and delivery eligibility and prepares a message. When you open WhatsApp, the prepared details are passed to WhatsApp. The store receives the message when you send it and uses it to contact you, confirm your request, and arrange pickup or delivery. WhatsApp handles information under its own privacy terms."],
        ["browser-storage-and-records", "Browser storage and records", "Your browser remembers your cart, coupon, and language preference. The current tab also keeps your checkout details so you can return to checkout. Confirming that you sent the WhatsApp message clears those saved details. Shopping requires no customer account. The website does not create customer, order, or payment records in its database. The store may keep WhatsApp conversations and handle payment records outside the site."],
        ["questions-about-your-information", "Questions about your information", "Use the store contact details below to ask how your information is used, or to request a correction or deletion. Share only the details needed to identify your request."],
      ],
      review: ["Confirm the privacy contact and how the store handles data requests.", "Confirm who can access order chats, how long chats and payment records are kept, and what the hosting provider logs."],
    },
    terms: {
      intro: "Use the catalogue to browse products and send an order request to Sridevi Collections through WhatsApp.",
      sections: [
        ["order-confirmation", "Order confirmation", "Review the prepared message and send it to the store. The store confirms the order, final amount, and pickup or delivery arrangements in WhatsApp. A cart or an unsent request does not reserve stock."],
        ["prices-stock-and-discounts", "Prices, stock, and discounts", "Checkout rechecks stock, prices, eligible offers, coupons, and delivery charges. Review any changes before sending the request. The store confirms what it can supply and the final total."],
        ["payment", "Payment", "The website does not collect payments. Follow the store’s instructions once your order is confirmed. The store may share payment details privately or arrange payment at pickup."],
        ["terms-cancellations", "Cancellations", "To cancel, reply in the original WhatsApp conversation as soon as possible. The store checks whether the order was confirmed, prepared, or paid. If the store cannot fulfil an order, use the same conversation to ask what happens to any amount already paid."],
      ],
      review: ["Confirm cancellation cutoffs and the process for prepaid orders cancelled by the shopper or the store."],
    },
    deliveryReturns: {
      intro: "Checkout shows the pickup or delivery options available for your order. The store confirms the arrangements in WhatsApp.",
      sections: [
        ["store-pickup", "Store pickup", "When pickup is enabled, there is no pickup fee or minimum order. Wait for the store to confirm when the order is ready and where to collect it."],
        ["delivery-areas-fees-and-timing", "Delivery areas, fees, and timing", "Home delivery is available when enabled and only for eligible areas listed at checkout. Fees, minimum orders, and any free delivery threshold depend on the area and are checked against your subtotal after discounts. Confirm the delivery timing with the store before paying."],
        ["delivery-cancellations", "Cancellations", "If you need to cancel, contact the store in the original WhatsApp conversation. Mention whether you have already paid or received a pickup or delivery confirmation."],
        ["returns-and-refunds", "Returns and refunds", "To ask about a return or refund, contact the store in the original WhatsApp conversation with the item, reason, and any payment reference. Ask the store to confirm eligibility and next steps before returning the item."],
        ["damaged-or-incorrect-products", "Damaged or incorrect products", "Message the store with the item name and a description of the issue. Include photos of the product and packaging if available. The store reviews the issue and discusses next steps with you. Your applicable consumer rights still apply."],
      ],
      review: [
        "Confirm delivery areas, fees, minimum order amounts, free delivery thresholds, and pickup and delivery timelines.",
        "Confirm which items are eligible for return, the return window and condition requirements, and who pays return shipping.",
        "Confirm the cancellation cutoff, refund request process, refund method and timeline, and how damaged or incorrect items are resolved.",
      ],
    },
  },
  te: {
    about: {
      intro: "శ్రీదేవి కలెక్షన్స్ గోవిందాపురం, పూండిలోని స్థానిక దుకాణం. బహుమతులు, ఆభరణాలు, బ్యాగులు, ఇంటి అలంకరణ వస్తువులు, రోజువారీ అవసరాల వస్తువులను మా కేటలాగ్‌లో చూడండి.",
      sections: [
        ["browse-and-build-your-cart", "వస్తువులను చూసి కార్ట్‌లో వేయండి", "పేరుతో వెతకండి లేదా వర్గాల వారీగా చూడండి. కావాల్సిన రకాన్ని, పరిమాణాన్ని ఎంచుకుని కార్ట్‌లో ధరలు, ఆఫర్లు చూసుకోండి."],
        ["order-through-whatsapp", "వాట్సాప్ ద్వారా ఆర్డర్ చేయండి", "ఆర్డర్లు అందుబాటులో ఉన్నప్పుడు చెక్అవుట్‌లో పికప్ లేదా డెలివరీ ఎంచుకోండి. సిద్ధమైన వాట్సాప్ సందేశాన్ని చూసి మీరే పంపండి. వస్తువుల లభ్యత, తుది మొత్తం, పికప్ లేదా డెలివరీ ఏర్పాట్లను దుకాణం నిర్ధారించే వరకు వేచి ఉండండి."],
      ],
    },
    privacy: {
      intro: "వస్తువులు చూసేటప్పుడు, వాట్సాప్ ఆర్డర్ అభ్యర్థన సిద్ధం చేసేటప్పుడు శ్రీదేవి కలెక్షన్స్ మీ సమాచారాన్ని ఎలా నిర్వహిస్తుందో ఈ ముసాయిదా వివరిస్తుంది.",
      sections: [
        ["information-you-provide", "మీరు ఇచ్చే సమాచారం", "చెక్అవుట్‌లో మీ ఫోన్ నంబర్, కార్ట్‌లోని వస్తువులు, పరిమాణాలు, నమోదు చేసిన కూపన్, పికప్ లేదా డెలివరీ ఎంపికను ఉపయోగిస్తాం. డెలివరీకి చిరునామా అవసరం. పేరు, గుర్తింపు స్థలం, అదనపు సూచనలు ఐచ్ఛికం."],
        ["how-the-information-is-used", "సమాచారాన్ని ఎలా ఉపయోగిస్తాం", "సైట్ ధరలు, స్టాక్, డిస్కౌంట్లు, డెలివరీ అర్హతను తనిఖీ చేసి సందేశాన్ని సిద్ధం చేస్తుంది. వాట్సాప్ తెరిచినప్పుడు సందేశ వివరాలు వాట్సాప్‌కు వెళ్తాయి. మీరు పంపాక దుకాణానికి సందేశం అందుతుంది. మిమ్మల్ని సంప్రదించడానికి, ఆర్డర్ నిర్ధారించడానికి, పికప్ లేదా డెలివరీ ఏర్పాటు చేయడానికి దుకాణం ఆ వివరాలను వాడుతుంది. వాట్సాప్‌కు తన గోప్యతా నిబంధనలు వర్తిస్తాయి."],
        ["browser-storage-and-records", "బ్రౌజర్ నిల్వ, రికార్డులు", "మా సైట్ కార్ట్, కూపన్, భాష ఎంపికను మీ బ్రౌజర్‌లో ఉంచుతుంది. చెక్అవుట్‌కు తిరిగి వచ్చినప్పుడు ఉపయోగించేందుకు మీ వివరాలు ఈ ట్యాబ్‌లో ఉంటాయి. వాట్సాప్ సందేశాన్ని పంపినట్లు మీరు నిర్ధారించినప్పుడు ఆ వివరాలు తొలగించబడతాయి. షాపింగ్‌కు ఖాతా అవసరం లేదు. సైట్ డేటాబేస్‌లో కస్టమర్, ఆర్డర్, చెల్లింపు రికార్డులు సృష్టించబడవు. దుకాణం వాట్సాప్ చాట్‌లు, చెల్లింపు రికార్డులను సైట్ వెలుపల నిర్వహించవచ్చు."],
        ["questions-about-your-information", "మీ సమాచారం గురించి ప్రశ్నలు", "మీ సమాచారం ఎలా ఉపయోగిస్తారో అడగడానికి లేదా దాన్ని సవరించమని, తొలగించమని కోరడానికి కింది దుకాణ వివరాలను ఉపయోగించండి. అభ్యర్థనను గుర్తించడానికి అవసరమైన వివరాలే ఇవ్వండి."],
      ],
      review: ["గోప్యతా ప్రశ్నలకు సంప్రదింపు వివరాలు, అభ్యర్థనల ప్రక్రియను నిర్ధారించాలి.", "చాట్‌లను ఎవరు చూడగలరో, చాట్‌లు మరియు చెల్లింపు రికార్డులను ఎంతకాలం ఉంచుతారో, హోస్టింగ్ సేవ ఏ సమాచారాన్ని నమోదు చేస్తుందో నిర్ధారించాలి."],
    },
    terms: {
      intro: "కేటలాగ్‌లో వస్తువులను చూసి శ్రీదేవి కలెక్షన్స్‌కు వాట్సాప్ ద్వారా ఆర్డర్ అభ్యర్థన పంపవచ్చు.",
      sections: [
        ["order-confirmation", "ఆర్డర్ నిర్ధారణ", "సిద్ధమైన సందేశాన్ని పరిశీలించి దుకాణానికి పంపండి. ఆర్డర్, తుది మొత్తం, పికప్ లేదా డెలివరీ వివరాలను దుకాణం వాట్సాప్‌లో నిర్ధారిస్తుంది. కార్ట్‌లో వేయడం వల్ల స్టాక్ రిజర్వ్ కాదు."],
        ["prices-stock-and-discounts", "ధరలు, స్టాక్, డిస్కౌంట్లు", "చెక్అవుట్‌లో స్టాక్, ధరలు, వర్తించే ఆఫర్లు, కూపన్లు, డెలివరీ ఛార్జీలను మళ్లీ తనిఖీ చేస్తాం. మొత్తం మారితే సందేశం పంపే ముందు చూసుకోండి. అందుబాటులో ఉన్న వస్తువులను, తుది మొత్తాన్ని దుకాణం నిర్ధారిస్తుంది."],
        ["payment", "చెల్లింపు", "వెబ్‌సైట్ చెల్లింపులు స్వీకరించదు. ఆర్డర్ నిర్ధారించిన తర్వాత దుకాణం సూచనలు పాటించండి. దుకాణం చెల్లింపు వివరాలను వ్యక్తిగతంగా పంపవచ్చు లేదా పికప్ సమయంలో చెల్లించే ఏర్పాటు చేయవచ్చు."],
        ["terms-cancellations", "రద్దు", "రద్దు చేయాలంటే వీలైనంత త్వరగా అదే వాట్సాప్ చాట్‌లో తెలియజేయండి. ఆర్డర్ నిర్ధారించారా, సిద్ధమైందా, చెల్లించారా అని దుకాణం తనిఖీ చేస్తుంది. దుకాణం ఆర్డర్ అందించలేకపోతే, ఇప్పటికే చెల్లించిన మొత్తం గురించి అదే చాట్‌లో అడగండి."],
      ],
      review: ["రద్దు గడువును, కస్టమర్ లేదా దుకాణం రద్దు చేసిన ముందస్తు చెల్లింపు ఆర్డర్ల ప్రక్రియను నిర్ధారించాలి."],
    },
    deliveryReturns: {
      intro: "మీ ఆర్డర్‌కు అందుబాటులో ఉన్న పికప్, డెలివరీ ఎంపికలు చెక్అవుట్‌లో చూడండి. వివరాలను దుకాణం వాట్సాప్‌లో నిర్ధారిస్తుంది.",
      sections: [
        ["store-pickup", "దుకాణంలో పికప్", "పికప్ అందుబాటులో ఉంటే రుసుము లేదా కనీస ఆర్డర్ మొత్తం ఉండదు. ఆర్డర్ ఎప్పుడు సిద్ధమవుతుందో, ఎక్కడ తీసుకోవాలో దుకాణంతో నిర్ధారించుకోండి."],
        ["delivery-areas-fees-and-timing", "డెలివరీ ప్రాంతాలు, రుసుము, సమయం", "హోమ్ డెలివరీ ప్రారంభించి ఉన్నప్పుడు చెక్అవుట్‌లో చూపే అర్హ ప్రాంతాలకు మాత్రమే అందుబాటులో ఉంటుంది. రుసుము, కనీస ఆర్డర్ మొత్తం, ఉచిత డెలివరీకి కావాల్సిన మొత్తం ప్రాంతాన్ని బట్టి మారుతాయి. వాటిని డిస్కౌంట్ల తర్వాతి మొత్తంతో లెక్కిస్తాం. చెల్లించే ముందు డెలివరీ సమయాన్ని దుకాణంతో నిర్ధారించుకోండి."],
        ["delivery-cancellations", "రద్దు", "రద్దు చేయాల్సి వస్తే అదే వాట్సాప్ చాట్‌లో దుకాణానికి తెలియజేయండి. ఇప్పటికే చెల్లించారా లేదా పికప్, డెలివరీ నిర్ధారణ వచ్చిందా అనేది చెప్పండి."],
        ["returns-and-refunds", "రిటర్నులు, రీఫండ్లు", "రిటర్న్ లేదా రీఫండ్ గురించి అడగడానికి అదే వాట్సాప్ చాట్‌లో వస్తువు పేరు, కారణం, చెల్లింపు రిఫరెన్స్ ఉంటే దాన్ని పంపండి. వస్తువు తిరిగి ఇచ్చే ముందు అర్హత, తదుపరి చర్యలను దుకాణంతో నిర్ధారించుకోండి."],
        ["damaged-or-incorrect-products", "దెబ్బతిన్న లేదా తప్పు వస్తువులు", "వస్తువు పేరు, సమస్య వివరాలతో దుకాణానికి సందేశం పంపండి. సాధ్యమైతే వస్తువు, ప్యాకింగ్ ఫొటోలు జత చేయండి. దుకాణం సమస్యను పరిశీలించి తదుపరి చర్యను మీతో చర్చిస్తుంది. వర్తించే వినియోగదారుల హక్కులు కొనసాగుతాయి."],
      ],
      review: [
        "డెలివరీ ప్రాంతాలు, రుసుములు, కనీస మొత్తం, ఉచిత డెలివరీ పరిమితులు, పికప్ మరియు డెలివరీ సమయాలను నిర్ధారించాలి.",
        "తిరిగి ఇవ్వగల వస్తువులు, గడువు, వస్తువు ఉండాల్సిన స్థితి, రిటర్న్ రవాణా రుసుము ఎవరు చెల్లిస్తారో నిర్ధారించాలి.",
        "రద్దు గడువు, రీఫండ్ అభ్యర్థన ప్రక్రియ, రీఫండ్ విధానం మరియు సమయం, దెబ్బతిన్న లేదా తప్పు వస్తువుల పరిష్కార ప్రక్రియను నిర్ధారించాలి.",
      ],
    },
  },
};
