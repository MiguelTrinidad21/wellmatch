import PrimaryButton from "../buttons/PrimaryButton";
import Translucent from "../overlay/Translucent";
import { BiLoaderAlt } from "react-icons/bi";

// Confirmation for accepting a job offer. If the applicant has other pending
// offers, they are listed (ticked by default) so they can be declined in the
// same step. Unticked offers stay pending.
export default function AcceptOfferDialog({
    offer,                 // { jobTitle, companyName }
    otherOffers = [],      // [{ applicationID, jobTitle, companyName, workType }]
    isLoadingOffers,
    selectedToDecline,     // array of applicationIDs
    setSelectedToDecline,
    onCancel,
    onConfirm,
    isLoading
}) {
    const allSelected = otherOffers.length > 0 && selectedToDecline.length === otherOffers.length;

    function toggleOffer(applicationID) {
        setSelectedToDecline(
            selectedToDecline.includes(applicationID)
                ? selectedToDecline.filter((id) => id !== applicationID)
                : [...selectedToDecline, applicationID]
        );
    }

    function toggleAll() {
        setSelectedToDecline(allSelected ? [] : otherOffers.map((item) => item.applicationID));
    }

    const declineCount = selectedToDecline.length;

    return (
        <>
            <Translucent />
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="accept-offer-heading"
                className="fixed top-1/2 left-1/2 z-40 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-[#F9FAFB] p-5 md:max-w-lg xl:p-7"
            >
                <h1 id="accept-offer-heading" className="font-bold text-lg mb-2 xl:text-xl">Accept this job offer?</h1>
                <p className="mb-5 xl:text-lg">
                    <span className="font-semibold">{offer.companyName}</span> will be notified that you accepted their offer for <span className="font-semibold">{offer.jobTitle}</span>. You can't change your answer after this.
                </p>

                {
                    isLoadingOffers ?
                        <div className="mb-5 flex items-center gap-2 text-sm text-gray-500">
                            <BiLoaderAlt className="animate-spin" size={18} />
                            Checking your other job offers...
                        </div>
                    : otherOffers.length > 0 &&
                        <div className="mb-5 flex min-h-0 flex-col rounded-xl border border-gray-200 bg-white">
                            <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-4 py-3">
                                <div>
                                    <p className="font-semibold text-sm md:text-[1rem]">
                                        {`You have ${otherOffers.length} other pending ${otherOffers.length > 1 ? "offers" : "offer"}. Decline ${otherOffers.length > 1 ? "them" : "it"} too?`}
                                    </p>
                                    <p className="text-xs text-gray-500 md:text-sm">Untick any offer you want to keep open, such as a part-time job.</p>
                                </div>
                                {
                                    otherOffers.length > 1 &&
                                    <button type="button" onClick={toggleAll} className="cursor-pointer shrink-0 text-xs font-semibold text-[#10B981] hover:underline md:text-sm">
                                        {allSelected ? "Untick all" : "Tick all"}
                                    </button>
                                }
                            </div>

                            <ul className="max-h-52 overflow-y-auto overscroll-contain">
                                {
                                    otherOffers.map((item) => {
                                        const checked = selectedToDecline.includes(item.applicationID);
                                        return (
                                            <li key={item.applicationID} className="border-b border-gray-100 last:border-b-0">
                                                <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-gray-50">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleOffer(item.applicationID)}
                                                        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-red-600"
                                                    />
                                                    <span className="min-w-0 text-sm">
                                                        <span className="block font-semibold wrap-break-word">{item.jobTitle}</span>
                                                        <span className="block text-gray-600 wrap-break-word">{`${item.companyName}${item.workType ? ` · ${item.workType}` : ""}`}</span>
                                                    </span>
                                                </label>
                                            </li>
                                        );
                                    })
                                }
                            </ul>
                        </div>
                }

                <div className="w-full flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                    <PrimaryButton
                        disabled={isLoading}
                        onClick={onCancel}
                        className={`bg-[#F9FAFB] font-bold text-black! ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                        Cancel
                    </PrimaryButton>
                    <PrimaryButton
                        disabled={isLoading || isLoadingOffers}
                        onClick={onConfirm}
                        className={`px-6 ${(isLoading || isLoadingOffers) ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                        <span className="flex items-center justify-center gap-2">
                            {isLoading && <BiLoaderAlt className="animate-spin text-white" size={20} />}
                            {declineCount > 0 ? `Accept & decline ${declineCount}` : "Accept"}
                        </span>
                    </PrimaryButton>
                </div>
            </div>
        </>
    );
}
