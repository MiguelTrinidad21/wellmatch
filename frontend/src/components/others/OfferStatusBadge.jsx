import { IoMdCheckmarkCircleOutline, IoMdCloseCircleOutline } from "react-icons/io";
import { MdOutlineHourglassEmpty } from "react-icons/md";

// Shows where a job offer stands: pending (status 'hired'), accepted or declined.
export default function OfferStatusBadge({ status, pendingLabel = "Awaiting response", className = "" }) {
    const styles = {
        "hired": {
            label: pendingLabel,
            icon: <MdOutlineHourglassEmpty size={16} className="shrink-0" />,
            color: "bg-amber-50 border-amber-300 text-amber-700"
        },
        "offer accepted": {
            label: "Offer accepted",
            icon: <IoMdCheckmarkCircleOutline size={16} className="shrink-0" />,
            color: "bg-[#F0FDF4] border-green-400 text-green-700"
        },
        "offer declined": {
            label: "Offer declined",
            icon: <IoMdCloseCircleOutline size={16} className="shrink-0" />,
            color: "bg-[#FFF1F2] border-red-400 text-red-600"
        }
    };

    const style = styles[status];
    if (!style) return null;

    return (
        <span className={`inline-flex items-center gap-1 w-fit whitespace-nowrap rounded-md border px-2 py-1 text-xs font-bold md:text-sm ${style.color} ${className}`}>
            {style.icon}
            {style.label}
        </span>
    );
}
