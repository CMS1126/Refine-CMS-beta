// @ts-expect-error html2pdf.js has no bundled TypeScript declarations
import html2pdf from 'html2pdf.js';

export async function downloadInvoicePdf(
  element: HTMLElement | null,
  filename: string
): Promise<void> {
  if (!element) return;
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  await html2pdf()
    .set({
      margin: 0,
      filename: safeName,
      image: { type: 'png' },
      html2canvas: {
        scale: 4,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      },
      jsPDF: { unit: 'mm', format: 'a5', orientation: 'portrait', compress: true },
    })
    .from(element)
    .save();
}
