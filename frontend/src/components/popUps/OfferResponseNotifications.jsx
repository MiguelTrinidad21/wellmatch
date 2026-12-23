import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { IoNotificationsOutline, IoClose } from "react-icons/io5";
import { IoMdCheckmarkCircle, IoMdCloseCircle } from "react-icons/io";
import { BiLoaderAlt } from "react-icons/bi";
import api from "../../apis/axios";
import useLockBodyScroll from "../../hooks/useLockBodyScroll";
import useIsDesktop from "../../hooks/useIsDesktop";

const POLL_INTERVAL_MS = 30000;
const SLIDE_DURATION_MS = 300; // keep in sync with duration-300 below

// Employer-side notifications for applicants who accepted or declined a job offer.
// Phones: bottom sheet. Tablets and desktops: dropdown under the button.
export default function OfferResponseNotifications() {
    const navigate = useNavigate();
    const isTabletUp = useIsDesktop(768); // Tailwind "md"

    // isOpen = panel is in the page; isVisible = panel has slid into place.
    // Keeping them separate lets the panel slide out before it is removed.
    const [isOpen, setIsOpen] = useState(false);
    const [isVisible, setIsVisible] = useState(false);
    const closeTimer = useRef(null);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);

    // Only lock the page behind the bottom sheet on small screens
    useLockBodyScroll(isOpen && !isTabletUp);

    const fetchNotifications = useCallback(() => {
        return api.get("/employer/notifications/offerResponses", { params: { limit: 30 } })
            .then((res) => {
                setNotifications(res?.data?.notifications || []);
                setUnreadCount(res?.data?.unreadCount || 0);
                setHasError(false);
            })
            .catch((error) => {
                console.log(error);
                setHasError(true);
            })
            .finally(() => setIsLoading(false));
    }, []);

    // Initial load + light polling while the tab is visible
    useEffect(() => {
        fetchNotifications();

        const intervalId = setInterval(() => {
            if (document.visibilityState === "visible") fetchNotifications();
        }, POLL_INTERVAL_MS);

        function handleVisibility() {
            if (document.visibilityState === "visible") fetchNotifications();
        }
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [fetchNotifications]);

    const openPanel = useCallback(() => {
        clearTimeout(closeTimer.current);
        fetchNotifications();
        setIsOpen(true);
        // Wait two frames so the panel is drawn in its hidden position first,
        // then slide it in.
        requestAnimationFrame(() => requestAnimationFrame(() => setIsVisible(true)));
    }, [fetchNotifications]);

    const closePanel = useCallback(() => {
        setIsVisible(false);
        clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setIsOpen(false), SLIDE_DURATION_MS);
    }, []);

    useEffect(() => () => clearTimeout(closeTimer.current), []);

    // Close with Escape
    useEffect(() => {
        if (!isOpen) return;
        function handleKey(event) {
            if (event.key === "Escape") closePanel();
        }
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [isOpen, closePanel]);

    function togglePanel() {
        if (isOpen && isVisible) closePanel();
        else openPanel();
    }

    async function openNotification(notification) {
        closePanel();

        if (!notification.isRead) {
            setNotifications((prev) =>
                prev.map((item) => item.notificationID === notification.notificationID ? { ...item, isRead: 1 } : item)
            );
            setUnreadCount((count) => Math.max(count - 1, 0));

            try {
                await api.patch(`/employer/notifications/offerResponses/${notification.notificationID}/read`);
            } catch (error) {
                console.log(error);
            }
        }

        navigate(`/employer/jobs/${notification.jobID}/applicants`, { state: { tab: "hired" } });
    }

    async function markAllAsRead() {
        setNotifications((prev) => prev.map((item) => ({ ...item, isRead: 1 })));
        setUnreadCount(0);

        try {
            await api.patch("/employer/notifications/offerResponses/readAll");
        } catch (error) {
            console.log(error);
            fetchNotifications();
        }
    }

    return (
        <div className="relative">
            <button
                type="button"
                onClick={togglePanel}
                aria-haspopup="dialog"
                aria-expanded={isVisible}
                aria-label={`Offer responses${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                className={`relative cursor-pointer flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-sm transition-colors duration-200 active:scale-[0.98] md:text-[1rem]
                    ${unreadCount > 0 ? "bg-[#10B981] border-transparent text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}
            >
                <IoNotificationsOutline size={20} className="shrink-0" />
                <span className="whitespace-nowrap">Offer Responses</span>
                {
                    unreadCount > 0 &&
                    <span className="flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-white text-[#10B981] text-xs font-bold">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                }
            </button>

            {
                isOpen &&
                <>
                    {/* Backdrop: dimmed on phones, invisible click-catcher on larger screens */}
                    <div
                        className={`fixed inset-0 z-30 bg-gray-800/50 md:bg-transparent transition-opacity duration-300 ease-out motion-reduce:transition-none ${isVisible ? "opacity-100" : "opacity-0"}`}
                        onClick={closePanel}
                    />

                    <div
                        role="dialog"
                        aria-label="Offer responses"
                        className={`fixed inset-x-0 bottom-0 z-40 flex max-h-[80vh] flex-col rounded-t-2xl bg-white shadow-2xl
                            md:absolute md:inset-x-auto md:bottom-auto md:right-0 md:top-full md:mt-2 md:w-104 md:max-h-[70vh] md:rounded-2xl md:border md:border-gray-200 md:origin-top-right
                            transition-[translate,scale,opacity] duration-300 ease-out motion-reduce:transition-none
                            ${isVisible
                                ? "translate-y-0 opacity-100 md:scale-100"
                                : "translate-y-full md:-translate-y-3 md:scale-95 md:opacity-0 pointer-events-none"}`}
                    >
                        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-gray-300 md:hidden" />

                        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
                            <div>
                                <h2 className="font-bold text-lg">Offer Responses</h2>
                                <p className="text-xs text-gray-500 md:text-sm">Applicants who answered your job offers</p>
                            </div>
                            <div className="flex items-center gap-2">
                                {
                                    unreadCount > 0 &&
                                    <button
                                        type="button"
                                        onClick={markAllAsRead}
                                        className="cursor-pointer whitespace-nowrap text-xs font-semibold text-[#10B981] hover:underline md:text-sm"
                                    >
                                        Mark all as read
                                    </button>
                                }
                                <button
                                    type="button"
                                    onClick={closePanel}
                                    aria-label="Close"
                                    className="cursor-pointer rounded-full p-1 text-gray-500 hover:bg-gray-100"
                                >
                                    <IoClose size={22} />
                                </button>
                            </div>
                        </div>

                        <div className="overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
                            {
                                isLoading ?
                                    <div className="flex justify-center py-10 text-gray-500">
                                        <BiLoaderAlt className="animate-spin" size={28} />
                                    </div>
                                : hasError && notifications.length === 0 ?
                                    <p className="px-5 py-10 text-center text-sm text-gray-500">Couldn't load notifications. Please try again.</p>
                                : notifications.length === 0 ?
                                    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-gray-500">
                                        <IoNotificationsOutline size={36} />
                                        <p className="text-sm">No responses yet. You'll see here when an applicant accepts or declines your job offer.</p>
                                    </div>
                                :
                                    <ul>
                                        {
                                            notifications.map((item) => {
                                                const accepted = item.type === "offer accepted";
                                                return (
                                                    <li key={item.notificationID} className="border-b border-gray-100 last:border-b-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => openNotification(item)}
                                                            className={`cursor-pointer flex w-full items-start gap-3 px-5 py-4 text-left transition-colors duration-150 hover:bg-gray-50 ${item.isRead ? "" : "bg-green-50/60"}`}
                                                        >
                                                            {
                                                                accepted ?
                                                                    <IoMdCheckmarkCircle size={28} className="mt-0.5 shrink-0 text-green-600" />
                                                                :
                                                                    <IoMdCloseCircle size={28} className="mt-0.5 shrink-0 text-red-600" />
                                                            }

                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-sm wrap-break-word text-gray-800">
                                                                    <span className="font-bold">{`${item.firstName} ${item.lastName}`}</span>
                                                                    {accepted ? " accepted " : " declined "}
                                                                    your job offer for
                                                                    <span className="font-bold">{` ${item.jobTitle}`}</span>
                                                                </p>
                                                                <p className={`mt-1 text-xs ${accepted ? "text-green-700" : "text-red-600"} font-semibold`}>
                                                                    {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                                                                </p>
                                                            </div>

                                                            {!item.isRead && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#10B981]" aria-label="Unread" />}
                                                        </button>
                                                    </li>
                                                );
                                            })
                                        }
                                    </ul>
                            }
                        </div>
                    </div>
                </>
            }
        </div>
    );
}
