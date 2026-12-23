import AuthNavBar from "../../components/navBars/AuthNavBar";
import SideBarOverlay from "../../components/overlay/SideBarOverlay";
import EmployerSideBar from "../../components/navBars/EmployerSideBar";
import PrimaryButton from "../../components/buttons/PrimaryButton";
import ConfirmationDialog from "../../components/popUps/ConfirmationDialog";
import WarningBox from "../../components/popUps/DeleteItemBox";
import OfferResponseNotifications from "../../components/popUps/OfferResponseNotifications";
import OfferStatusBadge from "../../components/others/OfferStatusBadge";

import { sideBarStore } from "../../zustand/stateHandlers";
import { useState, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { FaUserPlus } from "react-icons/fa6";;
import { FaListCheck } from "react-icons/fa6";
import { HiMiniVideoCamera } from "react-icons/hi2";
import { HiOutlineBriefcase } from "react-icons/hi";
import { IoMdCloseCircleOutline } from "react-icons/io";
import { MdOutlineCancel } from "react-icons/md";
import { MdGroups } from "react-icons/md";
import { RiGroupLine } from "react-icons/ri";
import { FaUsersSlash } from "react-icons/fa";
import { FiCalendar } from "react-icons/fi";

import ReactPaginateModule from "react-paginate";
import api from "../../apis/axios";
import useLockBodyScroll from "../../hooks/useLockBodyScroll";
import useIsDesktop from "../../hooks/useIsDesktop";

export default function ViewApplicants() {
    const ReactPaginate = ReactPaginateModule.default || ReactPaginateModule;
    const isDesktop = useIsDesktop();

    const navigate = useNavigate();
    const location = useLocation();
    const { jobID } = useParams();
    const { setEmployerActiveLink, sideBarStatus } = sideBarStore();
    useLockBodyScroll(sideBarStatus);

    const [status, setStatus] = useState("submitted");
    const [applicationID, setApplicationID] = useState(null);

    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [totalApplicants, setTotalApplicants] = useState(0);
    const [applicantList, setApplicantList] = useState([]);

    const [showRejectAll, setShowRejectAll] = useState(false);
    const [showReject, setShowReject] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);

    const [jobTitle, setJobTitle] = useState("");

    const activeStatus = ["submitted", "shortlisted", "interview"]
    const dateFormat = { year: 'numeric', month: 'long', day: 'numeric' };
    
    const applicantsPerPage = 5;

    async function fetchApplicants(page = 1, status, options = {}) {
        const { silent = false } = options;
        setStatus(status);

        try {
            const res = await api.get(`/employer/fetchApplicants`, {
                params: {
                    jobID,
                    status,
                    page,
                    limit: applicantsPerPage
                }
            });
            setJobTitle(res?.data?.jobTitle);
            setApplicantList(res?.data?.allApplicants);
            setTotalApplicants(res?.data?.pagination?.totalApplicants);
            setTotalPages(res?.data?.pagination?.totalPages);
            setCurrentPage(res?.data?.pagination?.currentPage);
        } catch (error) {
            console.log(error);
            if (!silent) {
                navigate("/forbidden");
            }
        }
    }

    async function updateStatus(applicationID, currentStatus, nextStatus) {
        setIsUpdating(true);
        try {
            await api.patch("/employer/updateApplicationStatus",
                {applicationID, nextStatus}
            );
            
            setShowConfirm(false);
            fetchApplicants(currentPage, currentStatus);

        } catch (error) {
            console.log(error);
        } finally {
            setIsUpdating(false);
        }
    }

    async function rejectApplicant(applicationID, currentStatus) {
        setIsUpdating(true)
        try {
            await api.patch("/employer/rejectApplicant", 
                { applicationID }
            );

            setShowReject(false);
            fetchApplicants(currentPage, currentStatus);
            
        } catch (error) {
            console.log(error);
        } finally {
            setIsUpdating(false);
        }
    }

    async function rejectAllApplicants(currentStatus) {
        setIsUpdating(true);
        try {
            await api.patch("/employer/applications/rejectAll",
                {jobID, currentStatus}
            );

            setShowRejectAll(false);
            fetchApplicants(1, currentStatus);
            
        } catch (error) {
            console.log(error);
        } finally {
            setIsUpdating(false);
        }
    }


    function handlePageClick(event) {
        const selectedPage = event.selected + 1;
        fetchApplicants(selectedPage, status);
    }
    
    useEffect(() => {
        setEmployerActiveLink("Applicants")
    }, [])


    // Re-fetch when the job changes or when a notification opens this page
    // (it passes { tab: "hired" } so the employer lands on "Offers Sent").
    useEffect(() => {
        fetchApplicants(1, location.state?.tab || "submitted"); 
    }, [jobID, location.key]);

    // Keep "Offers Sent" up to date while offers are still waiting for an answer.
    useEffect(() => {
        if (status !== "hired" || jobID === "selectFirst") return;
        const hasPendingOffer = applicantList?.some((item) => item.status === "hired");
        if (!hasPendingOffer) return;

        const intervalId = setInterval(() => {
            fetchApplicants(currentPage, "hired", { silent: true });
        }, 30000);

        return () => clearInterval(intervalId);
    }, [applicantList, currentPage, status, jobID]);

    // Poll for updates while any applicant is still awaiting skill-gap analysis.
    // Stops automatically once every visible applicant has a result.
    useEffect(() => {
        const hasPendingAnalysis = applicantList?.some(
            (item) =>
                item.concatJobSkills === null &&
                item.overallScore === null &&
                item.firstName !== "Deleted"
        );

        if (!hasPendingAnalysis) return;

        const intervalId = setInterval(() => {
            fetchApplicants(currentPage, status, { silent: true });
        }, 5000);

        return () => clearInterval(intervalId);
    }, [applicantList, currentPage, status]);


    return (
        <div className="lg:flex relative w-full min-w-0">
            <SideBarOverlay />
            <EmployerSideBar />

            <div className="w-full min-h-screen bg-[#F3F4F6] relative min-w-0">
                <AuthNavBar />

                {
                    showRejectAll &&
                    <WarningBox 
                        heading="Reject all applicants?"
                        bodyText="All active applicants for in this section will be marked as Rejected. This action cannot be undone."
                        buttonText="Reject all"
                        toggleFunction={() => setShowRejectAll(false)}
                        deleteFunction={() => rejectAllApplicants(status)}
                        isLoading={isUpdating}
                    />
                }

                {
                    showReject &&
                    <WarningBox 
                        heading="Reject Applicant?"
                        bodyText="This applicant will be marked as Rejected and removed from the active hiring process. This action cannot be undone."
                        buttonText="Reject"
                        toggleFunction={() => setShowReject(false)}
                        deleteFunction={() => rejectApplicant(applicationID, status)}
                        isLoading={isUpdating}
                    />
                }

                {
                    (showConfirm && status === "submitted") &&
                    <ConfirmationDialog 
                        heading="Shorlist Applicant?"
                        bodyText="This applicant will be moved to the Shortlisted stage, making it easier to review and compare with other promising candidates."
                        toggleFunction={() => setShowConfirm(false)}
                        confirmFunction={() => updateStatus(applicationID, status, "shortlisted")}
                        isLoading={isUpdating}
                    />
                }

                {
                    (showConfirm && status === "shortlisted") &&
                    <ConfirmationDialog 
                        heading="Move to Interview?"
                        bodyText="This action updates the applicant's status to Interview and notifies them that they have been selected to proceed to the next stage of the recruitment process. Interview details can be shared with the applicant at a later time."
                        toggleFunction={() => setShowConfirm(false)}
                        confirmFunction={() => updateStatus(applicationID, status, "interview")}
                        isLoading={isUpdating}
                    />
                }

                {
                    (showConfirm && status === "interview") &&
                    <ConfirmationDialog 
                        heading="Confirm Job Offer"
                        bodyText="You're about to send a job offer to this applicant which will notify them that your company has extended a job offer. You can proceed with communicating the offer details separately."
                        toggleFunction={() => setShowConfirm(false)}
                        confirmFunction={() => updateStatus(applicationID, status, "hired")}
                        isLoading={isUpdating}
                    />
                }

                
                <div className="sticky top-16 md:top-18 lg:top-24 lg:mt-2 z-20 lg:w-max lg:m-auto lg:rounded-full lg:shadow-lg">
                    <div className="flex gap-4  items-center px-6 py-4 bg-[#ECEFF3] overflow-x-auto scrollbar-none border-b border-gray-200 md:px-15 lg:px-5 lg:w-full lg:rounded-full lg:gap-2 xl:gap-4">
                        <PrimaryButton 
                            onClick={() => fetchApplicants(1, "submitted")} 
                            className={status === "submitted" ? "bg-[#10B981] px-4 border border-transparent transition-colors duration-200 ease-in" : "border border-[#E4E2DA] px-4 bg-white! text-[#666666]!"}
                        >
                            <span className="flex gap-2 items-center justify-center lg:text-sm xl:text-[1rem]">
                                <FaUserPlus size={20} />
                                New
                            </span>
                        </PrimaryButton>

                        <PrimaryButton 
                            onClick={() => fetchApplicants(1, "shortlisted")}    
                            className={status === "shortlisted" ? "bg-[#10B981] px-4 border border-transparent transition-colors duration-200 ease-in" : "border border-[#E4E2DA] px-4 bg-white! text-[#666666]!"}
                        >
                            <span className="flex gap-2 items-center justify-center lg:text-sm xl:text-[1rem]">
                                <FaListCheck size={20} />
                                Shortlisted
                            </span>
                        </PrimaryButton>
                        
                        <PrimaryButton 
                            onClick={() => fetchApplicants(1, "interview")}    
                            className={status === "interview" ? "bg-[#10B981] px-4 border border-transparent transition-colors duration-200 ease-in" : "border border-[#E4E2DA] px-4 bg-white! text-[#666666]!"}
                        >
                            <span className="flex gap-2 items-center justify-center lg:text-sm xl:text-[1rem]">
                                <HiMiniVideoCamera size={20} />
                                Interview
                            </span>
                        </PrimaryButton>
                        
                        <PrimaryButton 
                            onClick={() => fetchApplicants(1, "hired")}
                            className={status === "hired" ? "bg-[#10B981] px-4 border border-transparent transition-colors duration-200 ease-in" : "border border-[#E4E2DA] px-4 bg-white! text-[#666666]!"}
                        >
                            <span className="flex gap-2 items-center justify-center lg:text-sm xl:text-[1rem]">
                                <HiOutlineBriefcase size={20} />
                                Offers&nbsp;Sent
                            </span>
                        </PrimaryButton>
                        
                        <PrimaryButton 
                            onClick={() => fetchApplicants(1, "not selected")}
                            className={status === "not selected" ? "bg-[#10B981] px-4 border border-transparent transition-colors duration-200 ease-in" : "border border-[#E4E2DA] px-4 bg-white! text-[#666666]!"}
                        >
                            <span className="flex flex-row gap-2 items-center justify-center lg:text-sm xl:text-[1rem]">
                                <IoMdCloseCircleOutline size={20} />
                                Past&nbsp;Applicants
                            </span>
                        </PrimaryButton>
                        
                    </div>

                    <div className="lg:hidden pointer-events-none absolute left-0 top-0 h-full w-7 bg-linear-to-r from-white to-transparent md:w-20" />

                    <div className="lg:hidden pointer-events-none absolute right-0 top-0 h-full w-7 bg-linear-to-l from-white to-transparent md:w-20" />                  
                </div>  

                <div className="relative z-10 flex justify-end px-6 pt-5 md:px-15 md:pt-6 lg:px-10 xl:px-30">
                    <OfferResponseNotifications />
                </div>


                {
                    jobID === "selectFirst" ?
                        <div className="w-full absolute top-1/2 -translate-y-1/2 flex flex-col gap-2 items-center">
                            <MdGroups className="text-gray-500" size={45} />
                            <p className="text-gray-500 text-sm md:text-[1rem]">Select a job to see the list of its applicants</p>
    
                            <PrimaryButton to="/employer/jobs">Select a job</PrimaryButton>
                        </div>
                    :
                        <div className="w-full p-6 md:pt-6 md:pb-10 md:px-15 lg:px-10 xl:px-30">
                            {
                                status === "submitted" &&
                                <>
                                    <h1 className="font-bold text-2xl mb-2 text-center">New Applicants</h1>
                                    <p className="text-gray-600 text-center font-semibold mb-10 text-sm md:text-[1rem]">Review newly submitted applications and decide which candidates to move forward.</p>                                
                                </>
                            }
                            {
                                status === "shortlisted" &&
                                <>
                                    <h1 className="font-bold text-2xl mb-2 text-center">Shortlisted Applicants</h1>
                                    <p className="text-gray-600 text-center font-semibold mb-10 text-sm md:text-[1rem]">Compare your shortlisted candidates and select who to invite for the next stage.</p>                                
                                </>
                            }
                            {
                                status === "interview" &&
                                <>
                                    <h1 className="font-bold text-2xl mb-2 text-center">Interview Candidates</h1>
                                    <p className="text-gray-600 text-center font-semibold mb-10 text-sm md:text-[1rem]">Manage applicants currently in the interview stage and track their progress.</p>                                
                                </>
                            }
                            {
                                status === "hired" &&
                                <>
                                    <h1 className="font-bold text-2xl mb-2 text-center">Offers Sent</h1>
                                    <p className="text-gray-600 text-center font-semibold mb-10 text-sm md:text-[1rem]">View applicants who received this job offer and whether they accepted or declined it.</p>                                
                                </>
                            }
                            {
                                status === "not selected" &&
                                <>
                                    <h1 className="font-bold text-2xl mb-2 text-center">Past Applicants</h1>
                                    <p className="text-gray-600 text-center font-semibold mb-10 text-sm md:text-[1rem]">View applications that are no longer active, including rejected and withdrawn applicants.</p>                                
                                </>
                            }


                            {
                                applicantList.length === 0 ?
                                <div className="w-full flex flex-col items-center gap-3 mt-10 text-gray-500">
                                    <FaUsersSlash size={45} />
                                    <p className="text-sm md:text-[1rem]">There are no applicants in this section</p>
                                </div>
                            :   
                                <div className="w-full">

                                    <div className="rounded-2xl mb-10 flex items-center justify-between w-full p-4 md:p-5 bg-white">
                                        <div className="flex items-center gap-3 md:gap-4">
                                            <div className="bg-green-100 min-w-0 shrink-0 p-1 w-11 h-11 rounded-xl flex justify-center items-center">
                                                <HiOutlineBriefcase size={25} className="text-green-700"/>
                                            </div>
                                            <div className="max-w-100 xl:max-w-150">
                                                <p className="text-sm text-gray-600">Applicants for</p>
                                                <p className="font-bold text-lg">{jobTitle}</p>
                                            </div>
                                        </div>
                                        <div className="hidden md:flex rounded-xl border border-gray-300 py-2 p-5 items-center gap-2 bg-white">
                                            <RiGroupLine className="text-gray-700" />
                                            <p className="text-gray-600 font-medium text-sm"><span className="text-black font-bold text-[1rem]">{totalApplicants}</span>&nbsp;{`${totalApplicants > 1 ? "applicants" : "applicant"}`}</p>
                                        </div>                                        
                                    </div>

                                    <div className="flex justify-between items-center mb-3">
                                        <div className="md:hidden rounded-xl border border-gray-300 py-2 px-2 flex items-center gap-2 bg-white">
                                            <RiGroupLine className="text-gray-700" />
                                            <p className="text-gray-600 font-medium text-sm"><span className="text-black font-bold text-[1rem]">{totalApplicants}</span>{`${totalApplicants > 1 ? " applicants" : " applicant"}`}</p>
                                        </div>
                                        {
                                            activeStatus.includes(status) &&
                                            <PrimaryButton 
                                                onClick={() => setShowRejectAll(true)}
                                                className="text-sm md:ml-auto flex items-center gap-1 rounded-lg bg-red-600 shadow-md"
                                            >
                                                <MdOutlineCancel size={20} />
                                                Reject all
                                            </PrimaryButton>
                                        }
                                    </div>
                                    
                                    <div className={`w-full gap-3 ${status === "hired" ? "grid md:grid-cols-2 lg:flex lg:flex-col" : "flex flex-col"}`}>
                                        {
                                            applicantList?.map((item) => (
                                                <div key={item.applicationID} className={`w-full rounded-2xl shadow-sm bg-white p-4 ${status === "hired" ? "flex flex-col lg:hidden" : "md:hidden"}`}>
                                                    <div className="mb-10">
                                                        {status === "hired" ?
                                                            <div className="flex justify-end">
                                                                <OfferStatusBadge status={item.status} />
                                                            </div>
                                                        : status === "not selected" ?
                                                            <div className="w-fit ml-auto bg-red-50 p-1 rounded-md max-h-fit border border-red-400">
                                                                <h2 className="font-bold text-[16px] text-right text-red-600">{item.status === "not selected" ? "Rejected" : "Withdrew"}</h2>
                                                            </div>
                                                        : item.overallScore !== null ?
                                                            <div className={`ml-auto w-fit p-1 rounded-md max-h-fit border ${(item.overallScore >= 60) ? "bg-[#F0FDF4] border-green-400 text-green-600" : "bg-[#FFF1F2] border-red-600 text-red-600"}`}>
                                                                <h2 className="font-bold text-[16px] text-right">{`${item.overallScore}% Match`}</h2>
                                                            </div>  
                                                        : (item.concatJobSkills === null && item.overallScore === null) ||
                                                          (item.firstName === "Deleted" && item.overallScore === null) ||
                                                          (!item.concatResumeSkills) ?
                                                            <div className={`ml-auto w-fit p-1 rounded-md max-h-fit border bg-slate-100 border-slate-300`}>
                                                                <h2 className="font-bold text-sm text-gray-800 text-right">No Match Score</h2>
                                                            </div>  
                                                        :
                                                            <div className={`ml-auto p-1 rounded-md w-fit border bg-slate-100 border-slate-300`}>
                                                                <h2 className="font-bold w-full text-sm text-gray-800 text-right">Awaiting Review</h2>
                                                            </div>  
                                                        }                                                                                            
                                                    </div>

                                                    <h1 className="font-bold text-lg mb-2">{`${item.firstName} ${item.lastName}`}</h1>                                                            
                                                    <p className={`text-gray-500 ${(status === "hired" && item.offerRespondedAt) ? "mb-2" : "mb-10"} text-sm flex items-center gap-2`}><FiCalendar size={18} />{`Submitted on ${new Date(item.applicationDate).toLocaleDateString('en-US', dateFormat)}`}</p>
                                                    {
                                                        (status === "hired" && item.offerRespondedAt) &&
                                                        <p className="text-gray-500 mb-10 text-sm flex items-center gap-2"><FiCalendar size={18} />{`Responded on ${new Date(item.offerRespondedAt).toLocaleDateString('en-US', dateFormat)}`}</p>
                                                    }
                                                    
            
                                                    <div className={`flex justify-between text-sm flex-wrap ${status === "hired" ? "mt-auto" : ""}`}>
                                                        {/* {
                                                            (item.concatJobSkills === null && item.overallScore === null) ?
                                                                <PrimaryButton disabled={true} className="opacity-60 text-[14px]! flex justify-center items-center gap-2">
                                                                    <BiLoaderAlt className="animate-spin"/>
                                                                    Preparing&nbsp;Analysis
                                                                </PrimaryButton>
                                                            :   
                                                                <PrimaryButton to={`/employer/applications/skillGapReport/${item.applicantID}/${item.jobID}/${item.resumeID}`} className="text-[14px]!">View Profile</PrimaryButton>
                                                        } */}
                                                        <PrimaryButton to={`/employer/applications/skillGapReport/${item.applicantID}/${item.jobID}/${item.resumeID}`} className="text-[14px]!">View Profile</PrimaryButton>
                                                        
                                                        {
                                                            status === "submitted" &&
                                                            <div className="flex gap-4">
                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowReject(true)
                                                                    }} 
                                                                    className="text-red-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Reject
                                                                </PrimaryButton>

                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowConfirm(true)
                                                                    }} 
                                                                    className="text-green-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Interested
                                                                </PrimaryButton>
                                                            </div>
                                                        }
                                                        {
                                                            status === "shortlisted" &&
                                                            <div className="flex gap-4">
                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowReject(true)
                                                                    }} 
                                                                    className="text-red-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Reject
                                                                </PrimaryButton>

                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowConfirm(true)
                                                                    }} 
                                                                    className="text-green-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Interview
                                                                </PrimaryButton>
                                                            </div>
                                                        }
                                                        {
                                                            status === "interview" &&
                                                            <div className="flex gap-4">
                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowReject(true)
                                                                    }} 
                                                                    className="text-red-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Reject
                                                                </PrimaryButton>

                                                                <PrimaryButton 
                                                                    onClick={() => {
                                                                        setApplicationID(item.applicationID)
                                                                        setShowConfirm(true)
                                                                    }} 
                                                                    className="text-green-600! bg-white px-0! text-[12px]! m:text-sm!"
                                                                >
                                                                    Send&nbsp;Offer
                                                                </PrimaryButton>
                                                            </div>
                                                        }
                                                    </div>
                                                </div>
                                            ))
                                        }

                                        <div className={`overflow-x-auto hidden rounded-2xl shadow-lg border border-gray-200 ${status === "hired" ? "lg:block lg:col-span-2" : "md:block"}`}>
                                            <table className="min-w-max w-full border-collapse bg-white">
                                                <thead>
                                                    <tr className="bg-gray-300/60">
                                                        <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Name</th>
                                                        {status === "hired" && <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Offer Response</th>}
                                                        <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Submitted on</th>
                                                        <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Match Score</th>
                                                        <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Skill Gap Analysis</th>
                                                        {(status !== "hired" && status !== "not selected") && <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Actions</th>}
                                                        {status === "not selected" && <th className="px-6 py-4 text-center font-bold text-black w-48 max-w-48">Status</th>}

                                                    </tr>
                                                </thead>
                                                
                                                <tbody>
                                                    {
                                                        applicantList?.map((item) => (
                                                            <tr key={item.applicationID} className="border-t-2 border-gray-200 text-sm">
                                                                <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">{`${item.firstName} ${item.lastName}`}</td>
                                                                {status === "hired" &&
                                                                    <td className="px-6 py-5 text-center w-48 max-w-48">
                                                                        <div className="flex flex-col items-center gap-1">
                                                                            <OfferStatusBadge status={item.status} />
                                                                            {item.offerRespondedAt && <span className="text-xs text-gray-500">{new Date(item.offerRespondedAt).toLocaleDateString('en-US', dateFormat)}</span>}
                                                                        </div>
                                                                    </td>
                                                                }
                                                                <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">{new Date(item.applicationDate).toLocaleDateString('en-US', dateFormat)}</td>
                                                                {
                                                                    item.overallScore !== null ?
                                                                        <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">{`${item.overallScore}%`}</td>
                                                                    : (item.concatJobSkills === null && item.overallScore === null) ||
                                                                      (item.firstName === "Deleted" && item.overallScore === null) || 
                                                                      (!item.concatResumeSkills) ?
                                                                        <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">No Match Score</td>
                                                                    :
                                                                        <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">Awaiting Review</td>
                                                                }
                                                                
                                                                <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold ">
                                                                    {/* {
                                                                       (item.concatJobSkills === null && item.overallScore === null) ?
                                                                            <PrimaryButton disabled={true} className="m-auto cursor-progress! opacity-60 rounded-md text-sm flex items-center justify-center gap-2">
                                                                                <BiLoaderAlt className="animate-spin"/>
                                                                                Preparing&nbsp;Analysis
                                                                            </PrimaryButton>
                                                                        :   
                                                                            <PrimaryButton to={`/employer/applications/skillGapReport/${item.applicantID}/${item.jobID}/${item.resumeID}`} className="m-auto rounded-md text-sm">See Report</PrimaryButton>
                                                                    } */}
                                                                    <PrimaryButton to={`/employer/applications/skillGapReport/${item.applicantID}/${item.jobID}/${item.resumeID}`} className="m-auto rounded-md text-sm">View Profile</PrimaryButton>
                                                                </td>

                                                                {status === "submitted" &&
                                                                    <td className="px-6 py-5 text-center w-48 max-w-48">
                                                                        <div className="flex items-center justify-center gap-5">
                                                                            <PrimaryButton
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowConfirm(true)
                                                                                }} 
                                                                                className="text-green-600! text-sm bg-white px-0!"                                        
                                                                            >
                                                                                Interested
                                                                            </PrimaryButton>

                                                                            <PrimaryButton 
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowReject(true)
                                                                                }} 
                                                                                className="text-red-600! bg-white px-0!"
                                                                            >
                                                                                Reject
                                                                            </PrimaryButton>
                                                                        </div>
                                                                    </td>
                                                                }

                                                                {status === "shortlisted" &&
                                                                    <td className="px-6 py-5 text-center w-48 max-w-48">
                                                                        <div className="flex items-center justify-center gap-3">
                                                                            <PrimaryButton 
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowConfirm(true)
                                                                                }} 
                                                                                className="text-green-600! bg-white px-0!"
                                                                            >
                                                                                Interview
                                                                            </PrimaryButton>
                                                                            <PrimaryButton 
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowReject(true)
                                                                                }} 
                                                                                className="text-red-600! bg-white px-0!"
                                                                            >
                                                                                Reject
                                                                            </PrimaryButton>
                                                                        </div>
                                                                    </td>
                                                                }

                                                                {status === "interview" &&
                                                                    <td className="px-6 py-5 text-center w-48 max-w-48">
                                                                        <div className="flex items-center justify-center gap-3">
                                                                            <PrimaryButton 
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowConfirm(true)
                                                                                }} 
                                                                                className="text-green-600! bg-white px-0!"
                                                                            >
                                                                                Send Offer
                                                                            </PrimaryButton>
                                                                            <PrimaryButton 
                                                                                onClick={() => {
                                                                                    setApplicationID(item.applicationID)
                                                                                    setShowReject(true)
                                                                                }} 
                                                                                className="text-red-600! bg-white px-0!"
                                                                            >
                                                                                Reject
                                                                            </PrimaryButton>
                                                                        </div>
                                                                    </td>
                                                                }
                                                                
                                                                {status === "not selected" && <td className="px-6 py-5 text-center w-48 max-w-48 wrap-break-word font-semibold">{item.status === "not selected" ? "Rejected" : "Withdrew"}</td>}

                                                                
                                                                
                                                            </tr>
                                                        ))
                                                    }
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            }

                            {totalPages > 1 && (
                                <ReactPaginate
                                    pageCount={totalPages}
                                    forcePage={currentPage - 1}
                                    onPageChange={handlePageClick}

                                    previousLabel="<"
                                    nextLabel=">"
                                    breakLabel="..."

                                    // Responsive page count
                                    marginPagesDisplayed={isDesktop ? 2 : 1}
                                    pageRangeDisplayed={isDesktop ? 3 : 1}

                                    containerClassName="
                                        flex
                                        justify-center
                                        items-center
                                        gap-1
                                        sm:gap-2
                                        my-6
                                        w-full
                                    "

                                    pageLinkClassName="
                                        flex
                                        items-center
                                        justify-center
                                        min-w-9
                                        h-9
                                        px-2
                                        rounded-lg
                                        text-sm
                                        sm:min-w-10
                                        sm:h-10
                                        sm:px-4
                                        sm:text-base
                                        cursor-pointer
                                        transition-colors
                                        duration-200
                                    "

                                    activeLinkClassName="
                                        bg-[#2B2B2B]
                                        text-white
                                    "

                                    previousLinkClassName="
                                        flex
                                        items-center
                                        justify-center
                                        min-w-9
                                        h-9
                                        px-2
                                        rounded-md
                                        bg-white
                                        shadow
                                        text-sm
                                        sm:min-w-10
                                        sm:h-10
                                        sm:px-4
                                        sm:text-base
                                        cursor-pointer
                                        hover:bg-gray-100
                                    "

                                    nextLinkClassName="
                                        flex
                                        items-center
                                        justify-center
                                        min-w-9
                                        h-9
                                        px-2
                                        rounded-md
                                        bg-white
                                        shadow
                                        text-sm
                                        sm:min-w-10
                                        sm:h-10
                                        sm:px-4
                                        sm:text-base
                                        cursor-pointer
                                        hover:bg-gray-100
                                    "

                                    disabledClassName="
                                        opacity-40
                                        pointer-events-none
                                    "
                                />
                            )}
                            
                        </div>
                }

                
            </div>

        </div>
    )
}