"use client";

import { useEffect, useRef, useState } from "react";
import type { OrderRecord } from "@/types/store";
import { Download } from "lucide-react";
import { drawInvoice } from "@/lib/invoiceImage";

interface InvoiceReceiptCardProps {
  order: OrderRecord;
  isEn: boolean;
}

/**
 * Classic paper invoice drawn on a canvas, so the customer can copy / save one
 * compact image and paste it into WhatsApp instead of sending long typed text.
 */
export function InvoiceReceiptCard({ order, isEn }: InvoiceReceiptCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("happy-farm-invoice.png");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawInvoice(canvas, order, isEn);
    setFileName(`happy-farm-invoice-${order.orderNumber}.png`);
    setDataUrl(canvas.toDataURL("image/png"));
  }, [order, isEn]);

  return (
    <div className="mt-6">
      <div className="overflow-hidden rounded-xl border border-border-hairline bg-[#FBF7EF] shadow-[0_18px_40px_-24px_rgba(20,14,9,0.55)]">
        <canvas
          ref={canvasRef}
          className="block h-auto w-full"
          role="img"
          aria-label={isEn ? "Order invoice" : "فاتورة الطلب"}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        {dataUrl && (
          <a
            href={dataUrl}
            download={fileName}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-accent/50 bg-accent/12 px-4 text-xs font-bold text-accent transition-colors hover:bg-accent/20"
          >
            <Download className="h-3.5 w-3.5" />
            {isEn ? "Save the invoice image" : "حفظ صورة الطلب"}
          </a>
        )}
        <span className="text-[11px] text-ink-muted">
          {isEn
            ? "Long-press the invoice to save it, then attach it in WhatsApp."
            : "اضغط مطولاً على الفاتورة لحفظها، وبعدها أرفقها في واتساب."}
        </span>
      </div>
    </div>
  );
}
