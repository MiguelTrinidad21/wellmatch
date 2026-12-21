import PrimaryButton from "../buttons/PrimaryButton"
import { BiLoaderAlt } from "react-icons/bi";
import Translucent from "../overlay/Translucent";

export default function WarningBox({ 
    heading, 
    toggleFunction, 
    deleteFunction,
    buttonText = "Delete",
    bodyText = "Are you sure you want to delete this?",
    isLoading,
    buttonClass = ""
 }) {
    return (
        <>
            <Translucent />
            <div className="rounded-2xl bg-[#F9FAFB] fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 p-5 w-70 z-40 md:w-100 xl:p-7">
                <h1 className="font-bold text-lg mb-2 xl:text-xl">{heading}</h1>
                <p className="whitespace-pre-line mb-10 xl:text-lg">{bodyText}</p>

                {/* {error && <p className="text-sm text-red-600">{error}</p>} */}

                <div className="w-full flex justify-end gap-3">
                    <PrimaryButton disabled={isLoading} onClick={toggleFunction} className={` bg-[#F9FAFB] font-bold text-black! ${buttonClass} ${isLoading ? "opacity-50 cursor-not-allowed" : undefined}`}>Cancel</PrimaryButton>
                    <PrimaryButton disabled={isLoading} className={` text-white! bg-red-600 ${buttonClass} ${isLoading ? "opacity-50 cursor-not-allowed" : undefined}`} onClick={deleteFunction}>
                        
                        {isLoading ? 
                            <span className="flex items-center gap-2">
                                <BiLoaderAlt className="animate-spin text-white" size={20} />
                                {buttonText}
                            </span>
                        : buttonText}
                    </PrimaryButton>
                </div>
            </div>
        </>
    )
}