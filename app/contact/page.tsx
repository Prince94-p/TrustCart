"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Mail, MapPin, MessageSquare, ShieldCheck } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("General Inquiry");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }
    setSubmitted(true);
    toast.success("Message recorded for the TrustCart team.");
  };

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-8">
      <div>
        <p className="text-[11px] font-semibold tracking-widest uppercase text-blue-600">Support</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 mt-1">Contact TrustCart</h1>
        <p className="text-sm text-neutral-600 mt-2">
          Questions about W3C Verifiable Credentials, Polygon Amoy escrow, or seller onboarding? Reach out below.
        </p>
      </div>

      <div className="grid md:grid-cols-5 gap-6">
        <div className="md:col-span-2 space-y-4">
          <div className="card p-5 space-y-4">
            <div className="flex items-start gap-3">
              <Mail size={18} className="text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Email</p>
                <p className="text-sm font-semibold text-neutral-900 mt-0.5">support@trustcart.demo</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin size={18} className="text-blue-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Hackathon Track</p>
                <p className="text-sm font-semibold text-neutral-900 mt-0.5">Code Relay 5.0 · IIT Bhubaneswar</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck size={18} className="text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">Network</p>
                <p className="text-sm font-semibold text-neutral-900 mt-0.5">Polygon Amoy Testnet (Chain 80002)</p>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 card p-6">
          {submitted ? (
            <div className="py-10 text-center space-y-3">
              <span className="mx-auto h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 size={24} />
              </span>
              <h2 className="text-xl font-bold text-neutral-900">Thanks for reaching out!</h2>
              <p className="text-sm text-neutral-600 max-w-sm mx-auto">
                Your {topic.toLowerCase()} has been logged in this demo environment.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setMessage("");
                }}
                className="btn btn-secondary mt-2"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Full Name *</label>
                  <input
                    className="field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ananya Sharma"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    className="field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Topic</label>
                <select className="field" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option>General Inquiry</option>
                  <option>Seller Verification &amp; Credentials</option>
                  <option>Escrow &amp; Order Support</option>
                  <option>Report a Listing</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Message *</label>
                <textarea
                  rows={4}
                  className="field"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary bg-blue-600 hover:bg-blue-700 w-full">
                <MessageSquare size={15} /> Send Message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
