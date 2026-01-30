"use client";

import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Scissors, Loader2, Sparkles, AlertCircle, Camera } from "lucide-react";
import { CldUploadWidget } from "next-cloudinary";
import { generateStyle } from "@/app/actions/generateStyle";

export default function Home() {
  // Debug environment variables
  console.log("Environment Check:", {
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    preset: process.env.NEXT_PUBLIC_CLOUDINARY_PRESET_NAME,
    hfToken: process.env.HUGGING_FACE_TOKEN ? "Exists" : "Missing"
  });

  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "generating" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startAIWorkflow = async (url: string) => {
    setStatus("generating");
    setErrorMessage(null);
    try {
      const result = await generateStyle(url);
      setAiResult(result);
      setStatus("idle");
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || "An error occurred while generating your style.");
      setStatus("error");
    }
  };

  const startCamera = async () => {
    try {
      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMessage("Camera API is not supported in this browser. Please use a modern browser like Chrome, Firefox, or Safari.");
        setStatus("error");
        return;
      }

      // Check if we're on HTTPS or localhost (required for camera access)
      const isSecure = window.location.protocol === 'https:' || 
                       window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1';
      
      if (!isSecure) {
        setErrorMessage("Camera access requires HTTPS. Please use https:// or localhost.");
        setStatus("error");
        return;
      }

      // Request camera permission with better error handling
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setShowCamera(true);
        setErrorMessage(null); // Clear any previous errors
      }
    } catch (err: any) {
      console.error("Error accessing camera:", err);
      
      let errorMessage = "Unable to access camera.";
      let showInstructions = false;
      
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        errorMessage = "Camera permission was denied.";
        showInstructions = true;
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        errorMessage = "No camera found. Please connect a camera and try again.";
      } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
        errorMessage = "Camera is already in use by another application. Please close other apps using the camera.";
      } else if (err.name === "OverconstrainedError" || err.name === "ConstraintNotSatisfiedError") {
        // Retry with simpler constraints
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            setShowCamera(true);
            setErrorMessage(null);
          }
          return;
        } catch (retryErr: any) {
          errorMessage = "Unable to access camera with any settings.";
          if (retryErr.name === "NotAllowedError") {
            showInstructions = true;
          }
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setErrorMessage(errorMessage + (showInstructions ? " Check browser permissions and try again." : ""));
      setStatus("error");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  const capturePhoto = async () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        canvas.toBlob(async (blob) => {
          if (blob) {
            stopCamera();
            // Convert blob to data URL and upload to Cloudinary
            const reader = new FileReader();
            reader.onloadend = async () => {
              const base64data = reader.result as string;
              // Upload to Cloudinary using their upload API
              try {
                const formData = new FormData();
                formData.append('file', base64data);
                formData.append('upload_preset', process.env.NEXT_PUBLIC_CLOUDINARY_PRESET_NAME || 'stylecheck');
                
                const response = await fetch(
                  `https://api.cloudinary.com/v1_1/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || 'your-cloud-name'}/image/upload`,
                  {
                    method: 'POST',
                    body: formData,
                  }
                );
                
                const data = await response.json();
                if (data.secure_url) {
                  setOriginalImage(data.secure_url);
                  startAIWorkflow(data.secure_url);
                }
              } catch (err) {
                console.error("Upload error:", err);
                // Fallback: use data URL directly
                setOriginalImage(base64data);
                startAIWorkflow(base64data);
              }
            };
            reader.readAsDataURL(blob);
          }
        }, 'image/jpeg', 0.9);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white selection:bg-amber-500/30">
      <main className="container mx-auto px-6 py-20 flex flex-col items-center">
        
        {/* Header Section */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-16">
          <div className="bg-amber-500/10 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 border border-amber-500/20">
            <Scissors className="w-10 h-10 text-amber-500" />
          </div>
          <h1 className="text-6xl font-black tracking-tighter mb-2 italic uppercase">
            Style<span className="text-amber-500 underline decoration-amber-500/50">Check</span>
          </h1>
          <p className="text-slate-400 text-lg font-light tracking-widest uppercase">AI Virtual Stylist</p>
        </motion.div>

        {/* Interaction Card */}
        <div className="w-full max-w-4xl bg-slate-800/50 border border-slate-700 p-10 rounded-3xl backdrop-blur-xl shadow-2xl">
          
          {/* Default Upload State */}
          {status === "idle" && !aiResult && !showCamera && (
            <div className="flex flex-col items-center py-10">
              <div className="flex flex-col sm:flex-row gap-4 items-center">
              <CldUploadWidget 
                uploadPreset="stylecheck" 
                onSuccess={(result: any) => {
                  if (result?.event === "success") {
                    setOriginalImage(result.info.secure_url);
                    startAIWorkflow(result.info.secure_url);
                  }
                }}
                options={{
                  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, 
                  sources: ["local"],
                  multiple: false,
                  clientAllowedFormats: ["jpg", "png", "jpeg"],
                }}
              >
                  {({ open }) => (
                    <motion.button 
                      onClick={() => open()} 
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="group relative px-8 py-4 bg-amber-500 text-slate-900 font-bold rounded-2xl hover:bg-amber-400 transition-all flex items-center gap-3 text-lg shadow-[0_0_30px_rgba(245,158,11,0.3)]"
                    >
                      <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                      Upload Photo
                    </motion.button>
                  )}
                </CldUploadWidget>
                
                <div className="text-slate-500 text-sm">or</div>
                
                <motion.button
                  onClick={startCamera}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="group relative px-8 py-4 bg-slate-700 text-white font-bold rounded-2xl hover:bg-slate-600 transition-all flex items-center gap-3 text-lg border border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.1)]"
                >
                  <Camera className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  Take Photo
                </motion.button>
              </div>
              <p className="mt-6 text-slate-500 text-sm">Best for clear, front-facing portraits.</p>
            </div>
          )}

          {/* Camera View */}
          {showCamera && (
            <div className="flex flex-col items-center py-10">
              <div className="relative w-full max-w-md">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full rounded-2xl border-2 border-amber-500/50 shadow-2xl"
                />
                <canvas ref={canvasRef} className="hidden" />
              </div>
              <div className="flex gap-4 mt-6">
                <motion.button
                  onClick={capturePhoto}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-8 py-4 bg-amber-500 text-slate-900 font-bold rounded-xl hover:bg-amber-400 transition-all flex items-center gap-3"
                >
                  <Camera className="w-5 h-5" />
                  Capture
                </motion.button>
                <motion.button
                  onClick={stopCamera}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-8 py-4 bg-slate-700 text-white font-bold rounded-xl hover:bg-slate-600 transition-all border border-slate-600"
                >
                  Cancel
                </motion.button>
              </div>
            </div>
          )}

          {/* AI Generation State */}
          {status === "generating" && (
            <div className="flex flex-col items-center py-20 space-y-6 text-center">
              <Loader2 className="w-16 h-16 text-amber-500 animate-spin" />
              <h3 className="text-2xl font-bold">Styling your hair...</h3>
              <p className="text-slate-400">Our AI is rendering your new look. This usually takes 10-15 seconds.</p>
            </div>
          )}

          {/* Error State */}
          {status === "error" && (
            <div className="flex flex-col items-center py-10 text-center">
              <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
              <h3 className="text-xl font-bold mb-2">Something went wrong</h3>
              <p className="text-slate-400 mb-4 max-w-md">
                {errorMessage || "The AI server might be busy. Please try again."}
              </p>
              
              {/* Camera Permission Help */}
              {(errorMessage?.includes("permission") || errorMessage?.includes("Permission") || errorMessage?.includes("denied")) && (
                <div className="bg-slate-700/50 border border-slate-600 rounded-lg p-4 mb-4 text-left max-w-md">
                  <p className="text-sm text-slate-300 mb-3 font-semibold">Enable Camera Access:</p>
                  <div className="text-xs text-slate-400 space-y-2">
                    <div>
                      <strong className="text-slate-300">Chrome/Edge:</strong>
                      <ol className="list-decimal list-inside ml-2 mt-1 space-y-1">
                        <li>Click the camera icon in the address bar</li>
                        <li>Select "Always allow"</li>
                        <li>Refresh the page</li>
                      </ol>
                    </div>
                    <div>
                      <strong className="text-slate-300">Firefox:</strong>
                      <ol className="list-decimal list-inside ml-2 mt-1 space-y-1">
                        <li>Click the lock icon in the address bar</li>
                        <li>Go to Permissions → Camera</li>
                        <li>Select "Allow"</li>
                      </ol>
                    </div>
                    <div>
                      <strong className="text-slate-300">Safari:</strong>
                      <ol className="list-decimal list-inside ml-2 mt-1 space-y-1">
                        <li>Safari → Settings → Websites</li>
                        <li>Select Camera → Allow</li>
                        <li>Refresh the page</li>
                      </ol>
                    </div>
                  </div>
                </div>
              )}
              
              {/* API Key Help */}
              {errorMessage?.includes("API key") && (
                <div className="bg-slate-700/50 border border-slate-600 rounded-lg p-4 mb-4 text-left max-w-md">
                  <p className="text-sm text-slate-300 mb-2">To fix this:</p>
                  <ol className="text-xs text-slate-400 list-decimal list-inside space-y-1">
                    <li>Create a <code className="bg-slate-800 px-1 rounded">.env.local</code> file in your project root</li>
                    <li>Add: <code className="bg-slate-800 px-1 rounded">HUGGING_FACE_TOKEN=your_token_here</code></li>
                    <li>Get your token from <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline">huggingface.co/settings/tokens</a></li>
                    <li>Restart your dev server</li>
                  </ol>
                </div>
              )}
              
              <div className="flex gap-4">
                <button 
                  onClick={() => { 
                    setStatus("idle"); 
                    setErrorMessage(null);
                    setOriginalImage(null);
                    setShowCamera(false);
                    if (streamRef.current) {
                      streamRef.current.getTracks().forEach(track => track.stop());
                      streamRef.current = null;
                    }
                  }} 
                  className="px-6 py-2 bg-amber-500 text-slate-900 font-semibold rounded-lg hover:bg-amber-400 transition-colors"
                >
                  Go Back
                </button>
                {(errorMessage?.includes("permission") || errorMessage?.includes("Permission")) && (
                  <button 
                    onClick={() => {
                      setErrorMessage(null);
                      setStatus("idle");
                      startCamera();
                    }} 
                    className="px-6 py-2 bg-slate-700 text-white font-semibold rounded-lg hover:bg-slate-600 transition-colors border border-slate-600"
                  >
                    Try Again
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Final Before/After Result */}
          {aiResult && status === "idle" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-10">
              <div className="space-y-4">
                <p className="text-center text-xs font-bold uppercase tracking-widest text-slate-500">Original Look</p>
                <div className="rounded-2xl border-2 border-slate-700 overflow-hidden shadow-lg grayscale-[40%]">
                    <img src={originalImage!} alt="Original" className="w-full h-auto" />
                </div>
              </div>
              <div className="space-y-4 text-center">
                <p className="text-center text-xs font-bold uppercase tracking-widest text-amber-500">New AI Look</p>
                <div className="rounded-2xl border-2 border-amber-500 overflow-hidden shadow-[0_0_50px_rgba(245,158,11,0.2)]">
                    <img src={aiResult} alt="Transformed" className="w-full h-auto" />
                </div>
                <button className="w-full mt-6 py-4 bg-amber-500 text-slate-900 font-bold rounded-xl hover:bg-amber-400 transition-colors">
                  Book This Transformation
                </button>
                <button onClick={() => { setAiResult(null); setOriginalImage(null); }} className="text-slate-500 text-sm hover:text-white transition-colors">
                  Try another photo
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}