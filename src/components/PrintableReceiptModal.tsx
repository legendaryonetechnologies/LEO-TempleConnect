import React from 'react';
import { Printer, X } from 'lucide-react';
import { Donation, Booking, TempleBranch, AppSettings } from '../types';
import { BRAND } from '../lib/constants';
import { formatDisplayDate, formatINR } from '../lib/utils';
import { BrandLogo } from './BrandLogo';
import { btnPrimaryClass, btnSecondaryClass } from './ui';

interface PrintableReceiptModalProps {
  donation: Donation | null;
  linkedBooking?: Booking;
  branch?: TempleBranch;
  settings: AppSettings;
  onClose: () => void;
}

export const PrintableReceiptModal: React.FC<PrintableReceiptModalProps> = ({
  donation,
  linkedBooking,
  branch,
  settings,
  onClose,
}) => {
  if (!donation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5D9C8] bg-[#FDFBF7] shadow-2xl print-surface">
        <div className="flex items-center justify-between border-b border-[#E5D9C8] px-5 py-3 no-print">
          <span className="text-xs font-semibold tracking-wide text-[#6B1D2C] uppercase">
            Demo Acknowledgement Receipt Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className={btnPrimaryClass}
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className={btnSecondaryClass}
              aria-label="Close receipt preview"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white p-8 text-[#241A16]">
          <div className="flex items-start justify-between border-b-2 border-[#6B1D2C] pb-5">
            <div className="flex items-center gap-3.5">
              <BrandLogo size="lg" />
              <div>
                <h2 className="font-serif text-xl font-bold text-[#6B1D2C]">
                  {settings.trustName}
                </h2>
                <p className="text-xs text-[#6E5C52]">{branch?.name ?? settings.trustSubtitle}</p>
                <p className="mt-0.5 text-[11px] text-[#6E5C52]">
                  {branch?.address ?? settings.address}
                </p>
                <p className="text-[11px] text-[#6E5C52]">
                  {branch?.phone ?? settings.primaryPhone} · {settings.primaryEmail}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="inline-block rounded-md border border-[#FCD9A5] bg-[#FFF8ED] px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#9A3412] uppercase">
                DEMO RECEIPT
              </div>
              <p className="mt-2 font-mono text-sm font-bold text-[#241A16]">
                {donation.receiptNumber}
              </p>
              <p className="text-xs text-[#6E5C52]">
                Date: {formatDisplayDate(donation.date, settings.dateFormat)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl border border-[#E5D9C8] bg-[#FAF6EF] p-4 text-xs">
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-[#8A776C] uppercase">
                Received From (Fictional Alias)
              </p>
              <p className="mt-1 text-sm font-semibold text-[#241A16]">{donation.donorAlias}</p>
              {donation.contact && <p className="text-[#6E5C52]">{donation.contact}</p>}
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold tracking-wider text-[#8A776C] uppercase">
                Payment Reference
              </p>
              <p className="mt-1 font-medium text-[#241A16]">{donation.paymentMethodLabel}</p>
              <p className="text-[#6E5C52]">Ref ID: {donation.refId}</p>
            </div>
          </div>

          <table className="mt-5 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#D9CBB8] text-[10px] font-semibold tracking-wider text-[#6E5C52] uppercase">
                <th className="py-2">Description / Purpose</th>
                <th className="py-2">Linked Record</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Amount ({settings.currencySymbol})</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#EAE1D5]">
                <td className="py-3 font-medium text-[#241A16]">
                  {donation.purpose}
                  {linkedBooking && (
                    <div className="mt-0.5 text-[11px] font-normal text-[#6E5C52]">
                      {linkedBooking.serviceNameSnapshot} · {linkedBooking.participants} participant(s)
                    </div>
                  )}
                </td>
                <td className="py-3 font-mono text-[11px] text-[#6E5C52]">
                  {linkedBooking?.refId ?? 'Direct Contribution'}
                </td>
                <td className="py-3 font-medium text-[#241A16]">{donation.status}</td>
                <td className="py-3 text-right font-mono text-sm font-bold text-[#241A16]">
                  {formatINR(donation.amount, settings.currencySymbol)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="pt-3 text-right text-xs font-semibold text-[#4A3B32]">
                  Total Acknowledged (Demo):
                </td>
                <td className="pt-3 text-right font-mono text-base font-bold text-[#6B1D2C]">
                  {formatINR(donation.amount, settings.currencySymbol)}
                </td>
              </tr>
            </tfoot>
          </table>

          {donation.notes && (
            <p className="mt-4 rounded-lg border border-dashed border-[#D9CBB8] bg-[#FDFBF7] px-3 py-2 text-xs text-[#6E5C52]">
              <strong className="text-[#4A3B32]">Notes:</strong> {donation.notes}
            </p>
          )}

          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-amber-900">
            <strong>Notice:</strong> This is a simulated local demo acknowledgement generated by{' '}
            {BRAND.product}. No real payment was processed, and this receipt cannot be used for
            official, legal, or tax exemption claims (e.g., 80G). Demo trust reg: {settings.regNumberDemo}.
          </div>

          <div className="mt-6 flex items-end justify-between border-t border-[#E5D9C8] pt-4 text-[11px] text-[#6E5C52]">
            <div>
              <p className="font-medium text-[#241A16]">{BRAND.product}</p>
              <p>{BRAND.poweredBy} · {BRAND.tagline}</p>
            </div>
            <div className="text-right">
              <div className="mb-1 h-8 border-b border-dotted border-[#8A776C] w-36 ml-auto" />
              <p>Authorized Signatory (Demo)</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
