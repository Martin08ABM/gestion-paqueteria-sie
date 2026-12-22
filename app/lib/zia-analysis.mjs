import { extractZohoText, ZohoOcrError } from './zoho-ocr.mjs';
import { scanZohoBarcode } from './zoho-barcode.mjs';
import { analyzeZohoText } from './zoho-text-analytics.mjs';
import { createZiaTokenProvider, ZiaConfigurationError } from './zoho-zia-token.mjs';

let tokenProvider;

function fromEnvironment() {
  if (!tokenProvider) tokenProvider = createZiaTokenProvider({
    accountsOrigin: process.env.ZIA_ACCOUNTS_ORIGIN,
    clientId: process.env.ZIA_CLIENT_ID,
    clientSecret: process.env.ZIA_CLIENT_SECRET,
    refreshToken: process.env.ZIA_REFRESH_TOKEN,
  });
  return {
    getAccessToken: tokenProvider,
    apiOrigin: process.env.ZIA_API_ORIGIN,
    projectId: process.env.ZIA_PROJECT_ID,
    organizationId: process.env.ZIA_ORGANIZATION_ID,
    environment: process.env.ZIA_ENVIRONMENT,
    barcode: process.env.ZIA_BARCODE === 'true',
    textAnalytics: process.env.ZIA_TEXT_ANALYTICS === 'true',
  };
}

function uniqueMatches(text, regex) {
  return [...new Set([...text.matchAll(regex)].map(match => match[1].trim()).filter(Boolean))];
}

/** Only extract explicitly labelled values; never infer parties from generic NER. */
export function extractExplicitFields(text) {
  const clean = text.replace(/\r/g, '');
  const tracking = uniqueMatches(clean, /(?:^|\n)[ \t]*(?:n[úu]m(?:ero)?\.?[ \t]*(?:de[ \t]*)?)?(?:seguimiento|tracking|expedici[oó]n)[ \t]*[:#-][ \t]*([A-Za-z0-9][A-Za-z0-9 -]{3,79})[ \t]*(?=\n|$)/gim);
  const packageCounts = uniqueMatches(clean, /(?:^|\n)[ \t]*(?:bultos|paquetes|packages)[ \t]*[:#-][ \t]*(\d+)[ \t]*(?=\n|$)/gim);
  // An ID de paquete is not necessarily a carrier's tracking number.
  const packageIds = uniqueMatches(clean, /(?:^|\n)[ \t]*(?:id|d)[ \t]*de[ \t]+paquete[ \t]*[:#-][ \t]*([A-Za-z0-9][A-Za-z0-9 -]{3,79})[ \t]*(?=\n|$)/gim);
  const field = pattern => {
    const matches = uniqueMatches(clean, pattern);
    return matches.length === 1 ? matches[0].slice(0, 200) : '';
  };
  const carriers = [
    ['Correos Express', /\bcorreos\s+express\b/i], ['SEUR', /\bseur\b/i], ['MRW', /\bmrw\b/i],
    ['DHL', /\bdhl\b/i], ['UPS', /\bups\b/i], ['Correos', /\bcorreos\b/i],
  ];
  const carrierMatches = carriers.filter(([name, pattern]) => pattern.test(clean) && (name !== 'Correos' || !/\bcorreos\s+express\b/i.test(clean)));
  const labelledCarriers = uniqueMatches(clean, /(?:^|\n)[ \t]*(?:transportista|transportiste|carrier)[ \t]*[:#-][ \t]*([^\n]{1,200})/gim);
  const carrier = labelledCarriers.length === 1 ? labelledCarriers[0].slice(0, 200) : labelledCarriers.length > 1 ? '' : carrierMatches.length === 1 ? carrierMatches[0][0] : '';
  const sender = field(/(?:^|\n)[ \t]*(?:remitente|remitent|sender)[ \t]*[:#-][ \t]*([^\n]{1,200})/gim);
  // Handwritten arrival annotations can be merged into the sender line by OCR.
  // Do not guess whether the last word is part of a company name.
  const senderNeedsReview = /(?:^|\s)lleg[oó]\s*$/i.test(sender);
  return {
    fields: {
      carrier,
      sender: senderNeedsReview ? '' : sender,
      recipient: field(/(?:^|\n)[ \t]*(?:destinatario|destinatari|recipient)[ \t]*[:#-][ \t]*([^\n]{1,200})/gim),
      tracking: tracking.length === 1 ? tracking[0].slice(0, 200) : '',
      reference: field(/(?:^|\n)[ \t]*(?:referencia|refer[eè]ncia|reference)[ \t]*[:#-][ \t]*([^\n]{1,200})/gim),
      type: '', category: '', notes: '',
    },
    trackingCount: tracking.length,
    singlePackageConfirmed: packageCounts.length === 1 && Number(packageCounts[0]) === 1,
    packageIdHint: packageIds.length === 1 ? packageIds[0] : '',
    senderNeedsReview,
  };
}

/** Orchestrates Zia services; extra services are explicitly enabled because they consume quota. */
export async function analyzeZiaImage(image, kind, injected) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(image?.type)) throw new ZohoOcrError('invalid_image');
  const config = injected ?? fromEnvironment();
  const accessToken = await config.getAccessToken();
  const options = { apiOrigin: config.apiOrigin, projectId: config.projectId, organizationId: config.organizationId, environment: config.environment, accessToken, image };
  const ocr = await (config.ocr ?? extractZohoText)(options);
  if (!ocr.text.trim()) throw new ZohoOcrError('no_text');
  const { fields, trackingCount, singlePackageConfirmed, packageIdHint, senderNeedsReview } = extractExplicitFields(ocr.text);
  if (kind === 'delivery' && (trackingCount !== 1 || !singlePackageConfirmed)) throw new ZohoOcrError('ambiguous_delivery');

  const notices = [];
  if (senderNeedsReview) notices.push('El remitente puede incluir texto de otra zona; compruébalo en la imagen.');
  if (packageIdHint && !fields.tracking) notices.push(`Posible ID de paquete: ${packageIdHint}. Comprueba si es el número de seguimiento.`);
  if (config.barcode) {
    try {
      const code = await (config.scanBarcode ?? scanZohoBarcode)(options);
      if (code.content && fields.tracking && code.content.trim() !== fields.tracking) notices.push('El código leído no coincide con el seguimiento; compruébalo.');
      else if (code.content && !fields.tracking) notices.push('Se ha leído un código; comprueba el número de seguimiento en la imagen.');
    } catch { notices.push('No se pudo leer el código de barras.'); }
  }
  if (config.textAnalytics) {
    if (Array.from(ocr.text).length > 1500) notices.push('El texto supera el límite de Text Analytics.');
    else {
      try {
        const analysis = await (config.analyzeText ?? analyzeZohoText)({ ...options, text: ocr.text });
        const entities = analysis.flatMap(item => Array.isArray(item?.ner?.general_entities) ? item.ner.general_entities : [])
          .filter(item => ['Organization', 'Person'].includes(item?.ner_tag) && typeof item.token === 'string')
          .map(item => item.token.trim().slice(0, 60)).filter(Boolean);
        const hints = [...new Set(entities)].slice(0, 3);
        if (hints.length) notices.push(`Nombres detectados para revisar: ${hints.join(', ')}.`);
      }
      catch { notices.push('No se pudo completar Text Analytics.'); }
    }
  }
  const notice = ['Revisa todos los datos y completa los campos que falten.', ...notices].join(' ');
  return kind === 'delivery' ? { packages: [fields], notice } : { ...fields, notice };
}

export function ziaErrorResponse(error) {
  if (error instanceof ZiaConfigurationError) return { status: 503, message: 'El servicio Zia no está configurado o autorizado.' };
  if (error instanceof ZohoOcrError && error.code === 'invalid_image') return { status: 415, message: 'Zia admite imágenes JPEG, PNG o WebP. Selecciona otra imagen.' };
  if (error instanceof ZohoOcrError && error.code === 'ambiguous_delivery') return { status: 422, message: 'No se pudo identificar un único envío en el albarán. Revísalo y registra los paquetes manualmente.' };
  if (error instanceof ZohoOcrError && error.code === 'no_text') return { status: 422, message: 'No se pudo leer texto en la imagen. Prueba con otra foto.' };
  return { status: 503, message: 'No se pudo completar el análisis con Zia. Inténtalo más tarde.' };
}
