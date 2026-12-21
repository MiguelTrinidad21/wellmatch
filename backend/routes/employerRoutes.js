import express from "express";

import { authLimiter,generalLimiter, passwordResetLimiter } from "../middlewares/rateLimiter.js";

import { 
    registerAdmin,
    verifyEmployerCode,
    verifyCoEmployerCode, 
    loginEmployer, 
    logoutEmployer,
    verifyInvitationToken,
    registerCoEmployer,
    resendEmployerCode
} from "../controllers/employer/authenticateEmployers.js";

import { 
    verifyToken, 
    isEmployer, 
    isAdmin 
} from "../middlewares/authorizeUser.js";

import { 
    getCompany, 
    getCompanyMembers
 } from "../controllers/employer/getCompanyInfo.js"; 

import { 
    postJob, 
    getJobs,
    getSpecificJob,
    updateJobInfo,
    closeJob,
    reOpenJob,
    viewJob
} from "../controllers/employer/jobControllers.js";

import { 
    updatePersonalDetails,
    verifyEmailUpdateCode,
    resendEmailUpdateCode,
    changePassword,
    deleteAccount
} from "../controllers/employer/employerAccountSettings.js";

import { 
    updateStatus,
    rejectApplicant,
    rejectAllApplicants 
} from "../controllers/employer/updateJobApplications.js";

import {
    getJobInfo,
    getSkillGapReport,
    getCandidateHistory
} from "../controllers/employer/skillGapController.js"

import {
    getEmployerInfo,
    changePermission,
    removeEmployer
} from "../controllers/employer/manageEmployers.js"

import { 
    forgotPassword, 
    verifyPasswordCode, 
    resetPassword 
} from "../controllers/publicControllers/employerForgotPassword.js";

import handleMulterUpload from "../middlewares/handleCompanyPhotos.js";
import updateCompanyImages from "../controllers/employer/updateCompany.js";
import { sendEmployerInvitationEmail } from "../controllers/employer/inviteEmployer.js";
import { fetchApplicants } from "../controllers/employer/viewingApplicants.js";
import { viewResume } from "../controllers/employer/resumeViewer.js";
import {
    getOfferNotifications,
    markOfferNotificationRead,
    markAllOfferNotificationsRead
} from "../controllers/employer/offerNotifications.js";


const router = express.Router();

router.post("/register", generalLimiter, registerAdmin);
router.post("/forgotPassword", passwordResetLimiter, forgotPassword);
router.post("/forgotPassword/verifyCode", passwordResetLimiter, verifyPasswordCode);
router.post("/forgotPassword/verifyCode/resetPassword", passwordResetLimiter, resetPassword);
router.post("/emailSignUp/verify", verifyEmployerCode);
router.post("/emailSignUp/resendCode", resendEmployerCode);
router.post("/emailSignUp/:token/verify", verifyCoEmployerCode);
router.post("/registerCoEmployer/:token", generalLimiter, registerCoEmployer);
router.post("/login", authLimiter, loginEmployer);
router.post("/logout", logoutEmployer);
router.post("/companyProfile/invite", verifyToken, isAdmin, generalLimiter, sendEmployerInvitationEmail)
router.post("/postJob", verifyToken, isEmployer, postJob)
router.post("/changeEmail/resendCode", verifyToken, isEmployer, resendEmailUpdateCode)



router.get("/authorize", verifyToken, isEmployer, (req, res) => {
    return res.status(200).json({message: "Employer is authorized"});
})
router.get("/authorizeAdmin", verifyToken, isAdmin, (req, res) => {
    return res.status(200).json({message: "Admin is authorized"});
})
router.get("/company", verifyToken, isEmployer, getCompany);
router.get("/companyMembers", verifyToken, isEmployer, getCompanyMembers);
router.get("/invitations/verify/:token", verifyInvitationToken);
router.get("/getJobs", verifyToken, isEmployer, getJobs);
router.get("/jobs/:jobID", verifyToken, isEmployer, getSpecificJob);
router.get("/fetchApplicants", verifyToken, isEmployer, fetchApplicants);
router.get("/applications/skillGapReport", verifyToken, isEmployer, getSkillGapReport);
router.get("/applications/candidateHistory", verifyToken, isEmployer, getCandidateHistory);
router.get("/getAppliedJob", verifyToken, isEmployer, getJobInfo);
router.get("/viewResume/:resumeID", verifyToken, isEmployer, viewResume)
router.get("/viewJob/:jobID", verifyToken, isEmployer, viewJob)
router.get("/getEmployerInfo", verifyToken, isAdmin, getEmployerInfo)
router.get("/notifications/offerResponses", verifyToken, isEmployer, getOfferNotifications)

router.patch("/editCompany", verifyToken, isAdmin, handleMulterUpload, updateCompanyImages);
router.patch("/job/close/:jobID", verifyToken, isEmployer, closeJob)
router.patch("/job/reOpen/:jobID", verifyToken, isEmployer, reOpenJob)
router.patch("/updatePersonalDetails", verifyToken, isEmployer, updatePersonalDetails)
router.patch("/changePassword", verifyToken, isEmployer, changePassword)
router.patch("/updateApplicationStatus", verifyToken, isEmployer, updateStatus)
router.patch("/rejectApplicant", verifyToken, isEmployer, rejectApplicant)
router.patch("/applications/rejectAll", verifyToken, isEmployer, rejectAllApplicants)
router.patch("/editPermission", verifyToken, isAdmin, changePermission)
router.patch("/changeEmail/verify", verifyToken, isEmployer, verifyEmailUpdateCode)
router.patch("/notifications/offerResponses/readAll", verifyToken, isEmployer, markAllOfferNotificationsRead)
router.patch("/notifications/offerResponses/:notificationID/read", verifyToken, isEmployer, markOfferNotificationRead)


router.put("/updateJob/:jobID", verifyToken, isEmployer, updateJobInfo)

router.delete("/deleteAccount", verifyToken, isEmployer, deleteAccount)
router.delete("/removeEmployer", verifyToken, isAdmin, removeEmployer)



export default router;