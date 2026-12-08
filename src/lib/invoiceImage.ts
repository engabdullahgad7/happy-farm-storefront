import type { OrderRecord } from "@/types/store";
import { formatEGP } from "@/lib/format";
import { SITE_CONFIG } from "@/data/site";

const FONT_SANS =
  '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif';
const FONT_SERIF = 'Amiri, "Times New Roman", serif';

/**
 * Draws the classic paper invoice onto a canvas — the single source of truth
 * for both the on-screen receipt and the image we push to WhatsApp.
 */
export function drawInvoice(
  canvas: HTMLCanvasElement,
  order: OrderRecord,
  isEn: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
    const isAr = !isEn;
    const rows: Array<[string, string]> = [
      [isEn ? "Customer" : "العميل", order.customerName],
      [isEn ? "Mobile" : "الموبايل", order.phone],
      [isEn ? "Area" : "المنطقة", isEn ? "Cairo & Giza" : order.zoneNameAr],
      [isEn ? "Address" : "العنوان", order.address],
      [isEn ? "Payment" : "الدفع", order.paymentLabelAr],
    ];
    if (order.locationUrl) {
      rows.push([
        isEn ? "GPS pin" : "الموقع GPS",
        isEn ? "Location attached" : "تم إرفاق الموقع",
      ]);
    }
    if (order.notes) {
      rows.push([isEn ? "Notes" : "ملاحظات", order.notes]);
    }

    const W = 760;
    const pad = 40;
    const itemsTop = 172 + rows.length * 30 + 46;
    const itemLine = 34;
    const H = itemsTop + order.items.length * itemLine + 275;

    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = "#FBF7EF";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#C8A961";
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    const text = (
      value: string,
      x: number,
      y: number,
      opts: {
        size?: number;
        bold?: boolean;
        serif?: boolean;
        color?: string;
        align?: CanvasTextAlign;
      } = {}
    ) => {
      const size = opts.size ?? 16;
      ctx.font = `${opts.bold ? "700 " : "400 "}${size}px ${
        opts.serif ? FONT_SERIF : FONT_SANS
      }`;
      ctx.fillStyle = opts.color ?? "#2A2118";
      ctx.textAlign = opts.align ?? (isAr ? "right" : "left");
      ctx.direction = isAr ? "rtl" : "ltr";
      ctx.fillText(value, x, y);
    };

    const clip = (value: string, maxWidth: number) => {
      ctx.font = `500 15px ${FONT_SANS}`;
      if (ctx.measureText(value).width <= maxWidth) return value;
      let out = value;
      while (out.length > 4 && ctx.measureText(`${out}…`).width > maxWidth) {
        out = out.slice(0, -1);
      }
      return `${out}…`;
    };

    const rightX = isAr ? W - pad : pad;
    const leftX = isAr ? pad : W - pad;

    text("HAPPY FARM", isAr ? pad : W - pad, 74, {
      size: 30,
      bold: true,
      serif: true,
      align: isAr ? "left" : "right",
      color: "#8C1F17",
    });
    text(isEn ? "FRESH MEAT" : "المزرعة السعيدة", isAr ? pad : W - pad, 100, {
      size: 13,
      align: isAr ? "left" : "right",
      color: "#7A6A55",
    });

    text(isEn ? "ORDER INVOICE" : "فاتورة طلب", rightX, 74, {
      size: 19,
      bold: true,
      serif: true,
    });
    text(
      `${isEn ? "Order no." : "رقم الطلب"}: ${order.orderNumber}`,
      rightX,
      100,
      { size: 13, color: "#7A6A55" }
    );
    text(
      new Date(order.createdAt).toLocaleDateString(isAr ? "ar-EG" : "en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
      rightX,
      120,
      { size: 12, color: "#7A6A55" }
    );

    ctx.beginPath();
    ctx.moveTo(pad, 140);
    ctx.lineTo(W - pad, 140);
    ctx.strokeStyle = "#C8A961";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    let y = 178;
    rows.forEach(([label, value]) => {
      text(label, rightX, y, { size: 14, color: "#7A6A55", bold: true });
      const shown = clip(value, W - pad * 2 - 180);
      text(shown, leftX, y, {
        size: 15,
        bold: true,
        align: isAr ? "left" : "right",
      });
      y += 30;
    });

    y = itemsTop;
    ctx.fillStyle = "#F1E7D4";
    ctx.fillRect(pad - 8, y - 26, W - pad * 2 + 16, 34);
    text(isEn ? "Item" : "الصنف", rightX - 8, y - 3, {
      size: 13,
      bold: true,
      color: "#5B4A33",
    });
    text(isEn ? "Total" : "الإجمالي", pad + 8, y - 3, {
      size: 13,
      bold: true,
      color: "#5B4A33",
      align: isAr ? "left" : "right",
    });
    y += 26;

    order.items.forEach((item) => {
      const name = clip(`${item.nameAr} × ${item.quantity}`, W - pad * 2 - 200);
      text(name, rightX, y, { size: 14, bold: true });
      text(
        item.unitPriceEgp !== null
          ? formatEGP(item.unitPriceEgp * item.quantity, isAr ? "ar" : "en")
          : isEn
            ? "Market rate"
            : "بسعر اليوم",
        pad,
        y,
        { size: 14, align: isAr ? "left" : "right" }
      );
      y += 18;
      text(clip(item.variantSummaryAr, W - pad * 2 - 60), rightX, y, {
        size: 11,
        color: "#8A7860",
      });
      y += itemLine - 18;
      ctx.beginPath();
      ctx.moveTo(pad, y - 12);
      ctx.lineTo(W - pad, y - 12);
      ctx.strokeStyle = "#E6DBC5";
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    y += 24;
    const totalRow = (label: string, value: string, strong = false) => {
      text(label, rightX, y, {
        size: strong ? 18 : 14,
        bold: strong,
        serif: strong,
      });
      text(value, leftX, y, {
        size: strong ? 20 : 14,
        bold: true,
        serif: strong,
        align: isAr ? "left" : "right",
        color: strong ? "#8C1F17" : "#2A2118",
      });
      y += strong ? 36 : 26;
    };

    totalRow(
      isEn ? "Subtotal" : "المجموع الفرعي",
      formatEGP(order.subtotalEgp, isAr ? "ar" : "en")
    );
    totalRow(
      isEn ? "Chilled delivery" : "التوصيل المبرد",
      order.deliveryFeeEgp === 0
        ? isEn
          ? "Free"
          : "مجاني"
        : formatEGP(order.deliveryFeeEgp, isAr ? "ar" : "en")
    );

    ctx.beginPath();
    ctx.moveTo(pad, y - 12);
    ctx.lineTo(W - pad, y - 12);
    ctx.strokeStyle = "#C8A961";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    y += 18;
    totalRow(
      isEn ? "Total due" : "الإجمالي المستحق",
      formatEGP(order.totalEgp, isAr ? "ar" : "en"),
      true
    );

    text(
      isEn
        ? "Weight clause: the final price differs slightly with the butcher's cutting, up or down by weight of the cut."
        : "شرط الوزن: السعر النهائي يختلف قليلاً بحسب تقطيع الجزار؛ بالزيادة أو النقصان حسب وزن القطعية.",
      W / 2,
      y + 12,
      { size: 13, color: "#8C1F17", align: "center", bold: true }
    );
    text(
      isEn
        ? "Thank you for trusting Happy Farm — chilled delivery to your door."
        : "شكراً لثقتك في المزرعة السعيدة — توصيل مبرد حتى باب البيت.",
      W / 2,
      y + 32,
      { size: 12, color: "#7A6A55", align: "center" }
    );
    text(
      `${SITE_CONFIG.phones.primaryDisplay} — ${SITE_CONFIG.phones.secondaryDisplay}`,
      W / 2,
      y + 56,
      { size: 12, color: "#8C1F17", align: "center", bold: true }
    );
    text(
      isEn ? "HAPPY FARM | FRESH MEAT" : "HAPPY FARM | لحوم طازجة",
      W / 2,
      y + 76,
      { size: 11, color: "#A08F76", align: "center" }
    );


}

/** Same invoice, exported as a PNG data URL (used for the WhatsApp push). */
export function createInvoiceDataUrl(
  order: OrderRecord,
  isEn: boolean
): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  drawInvoice(canvas, order, isEn);
  return canvas.toDataURL("image/png");
}
