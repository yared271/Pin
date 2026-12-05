import html2canvas from 'html2canvas';

export interface ReceiptCanvasData {
  referenceNumber: string;
  formattedAmount: string;
  senderName: string;
  senderAccount: string;
  receiverName: string;
  receiverAccount: string;
  formattedDate: string;
  reason: string;
  totalDebited: string;
  serviceCharge: string;
  vat: string;
  disasterRecovery: string;
  qrCodeDataUrl?: string;
  logoUrl?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates an ultra-crisp PNG receipt image matching the CBE Transaction Summary card
 * directly via Canvas 2D so it never fails on Tailwind v4 oklch() colors or mobile viewports.
 */
export async function generateCbeReceiptPng(data: ReceiptCanvasData): Promise<string> {
  const scale = 2;
  const width = 420;
  const padX = 24;
  const cardPad = 24;
  const innerWidth = width - padX * 2 - cardPad * 2;

  // Pre-measure wrapped lines
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;
  mCtx.font = '14px "Plus Jakarta Sans", system-ui, sans-serif';

  const summaryText = `ETB ${data.formattedAmount} has been debited from ${data.senderName} ${data.senderAccount} for ${data.receiverName} ${data.receiverAccount} on ${data.formattedDate} with transaction ID: ${data.referenceNumber}. Reason: ${data.reason}`;
  const feeText = `Total Amount Debited: ETB${data.totalDebited} with Service Charge of ETB${data.serviceCharge}, VAT (15%) of ETB${data.vat} and Disaster Recovery (5%) of ETB${data.disasterRecovery}.`;

  const summaryLines = wrapTextLines(mCtx, summaryText, innerWidth);
  mCtx.font = '13px "Plus Jakarta Sans", system-ui, sans-serif';
  const feeLines = wrapTextLines(mCtx, feeText, innerWidth);

  const headerBannerH = 104;
  const cardTop = headerBannerH + 54;
  const qrSize = 188;
  const cardContentH =
    26 + // "Transaction Summary"
    summaryLines.length * 22 +
    14 +
    feeLines.length * 20 +
    22 +
    qrSize +
    24 +
    52 + // CBE footer
    cardPad * 2;
  const height = cardTop + cardContentH + 28;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Top Purple Banner
  ctx.fillStyle = '#701484';
  ctx.fillRect(0, 0, width, headerBannerH);

  // Shield icon + Thank you / Success
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(28, 22);
  ctx.lineTo(18, 26);
  ctx.lineTo(18, 34);
  ctx.quadraticCurveTo(18, 43, 28, 47);
  ctx.quadraticCurveTo(38, 43, 38, 34);
  ctx.lineTo(38, 26);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#701484';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 34.5);
  ctx.lineTo(27, 37.5);
  ctx.lineTo(33, 31.5);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Thank you', 48, 34);
  ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Success', 48, 52);

  // Center Floating Checkmark Badge
  const badgeCx = width / 2;
  const badgeCy = headerBannerH;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#701484';
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(badgeCx - 13, badgeCy + 1);
  ctx.lineTo(badgeCx - 3, badgeCy + 11);
  ctx.lineTo(badgeCx + 15, badgeCy - 9);
  ctx.stroke();

  // Subtitle
  ctx.fillStyle = '#334155';
  ctx.font = '600 13.5px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Transaction Completed Successfully!', width / 2, headerBannerH + 44);
  ctx.textAlign = 'left';

  // Summary Card Box
  const cardX = padX;
  const cardW = width - padX * 2;
  drawRoundedRect(ctx, cardX, cardTop, cardW, cardContentH, 16);
  ctx.fillStyle = '#f8f9fa';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.stroke();

  let cursorY = cardTop + cardPad + 10;
  const textX = cardX + cardPad;

  // Card label
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Transaction Summary', textX, cursorY);
  cursorY += 24;

  // Summary paragraph with bold highlights
  const boldTokens = [
    data.senderName,
    data.receiverName,
    data.referenceNumber,
  ].filter(Boolean);

  ctx.font = '14px "Plus Jakarta Sans", system-ui, sans-serif';
  for (const line of summaryLines) {
    let drawX = textX;
    // Highlight bold spans cleanly
    const segments = splitByTokens(line, boldTokens);
    for (const seg of segments) {
      ctx.font = seg.bold
        ? '700 14px "Plus Jakarta Sans", system-ui, sans-serif'
        : '400 14px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = seg.bold ? '#020617' : '#0f172a';
      ctx.fillText(seg.text, drawX, cursorY);
      drawX += ctx.measureText(seg.text).width;
    }
    cursorY += 22;
  }

  cursorY += 10;

  // Fee breakdown paragraph
  ctx.font = '400 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#1e293b';
  for (const line of feeLines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += 20;
  }

  cursorY += 14;

  // QR Code
  if (data.qrCodeDataUrl) {
    try {
      const qrImg = await loadImage(data.qrCodeDataUrl);
      const qrX = (width - qrSize) / 2;
      ctx.drawImage(qrImg, qrX, cursorY, qrSize, qrSize);
    } catch {
      // Ignore if QR image fails
    }
  }
  cursorY += qrSize + 20;

  // CBE Footer
  const footerCenterY = cursorY + 20;
  const footerStartX = width / 2 - 110;

  if (data.logoUrl) {
    try {
      const logoImg = await loadImage(data.logoUrl);
      ctx.drawImage(logoImg, footerStartX, footerCenterY - 18, 36, 36);
    } catch {
      ctx.fillStyle = '#701484';
      ctx.beginPath();
      ctx.arc(footerStartX + 18, footerCenterY, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#701484';
    ctx.beginPath();
    ctx.arc(footerStartX + 18, footerCenterY, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('Commercial Bank of Ethiopia', footerStartX + 46, footerCenterY - 2);
  ctx.fillStyle = '#64748b';
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.fillText('The bank you can always rely on!', footerStartX + 46, footerCenterY + 13);

  return canvas.toDataURL('image/png');
}

function splitByTokens(
  line: string,
  tokens: string[]
): Array<{ text: string; bold: boolean }> {
  if (!tokens.length) return [{ text: line, bold: false }];
  let result: Array<{ text: string; bold: boolean }> = [{ text: line, bold: false }];
  for (const token of tokens) {
    if (!token) continue;
    const next: Array<{ text: string; bold: boolean }> = [];
    for (const part of result) {
      if (part.bold) {
        next.push(part);
        continue;
      }
      const idx = part.text.indexOf(token);
      if (idx === -1) {
        next.push(part);
      } else {
        if (idx > 0) next.push({ text: part.text.slice(0, idx), bold: false });
        next.push({ text: token, bold: true });
        const after = part.text.slice(idx + token.length);
        if (after) next.push({ text: after, bold: false });
      }
    }
    result = next;
  }
  return result;
}

/**
 * Triggers a reliable PNG download from a data URL.
 */
export function triggerPngDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Sanitizes Tailwind v4 oklch() / oklab() colors in a cloned DOM tree for html2canvas,
 * with graceful fallback if html2canvas encounters unsupported CSS syntax.
 */
export async function captureElementToPng(
  element: HTMLElement,
  backgroundColor = '#ffffff'
): Promise<string> {
  const canvas = await html2canvas(element, {
    scale: 2.5,
    useCORS: true,
    backgroundColor,
    logging: false,
    onclone: (doc) => {
      // Convert any oklch/oklab/color-mix styles to safe rgb/hex values via computed style probe
      const all = doc.querySelectorAll('*');
      all.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const cs = doc.defaultView?.getComputedStyle(node);
        if (!cs) return;
        const props: Array<keyof CSSStyleDeclaration> = [
          'color',
          'backgroundColor',
          'borderColor',
          'borderTopColor',
          'borderRightColor',
          'borderBottomColor',
          'borderLeftColor',
        ];
        props.forEach((prop) => {
          const val = String(cs[prop] || '');
          if (val.includes('oklch') || val.includes('oklab') || val.includes('color-mix')) {
            if (prop === 'backgroundColor') node.style.backgroundColor = backgroundColor;
            else if (prop === 'color') node.style.color = '#1e293b';
            else (node.style as any)[prop] = '#e2e8f0';
          }
        });
      });
    },
  });
  return canvas.toDataURL('image/png');
}
