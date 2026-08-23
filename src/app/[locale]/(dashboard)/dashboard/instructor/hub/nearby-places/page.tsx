"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  MapPin,
  Phone,
  MessageCircle,
  Mail,
  Star,
  Compass,
  Wrench,
  Tag,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  isRecordingPlacesEnabled,
  getNearbyRecordingPlaces,
  revealRecordingPlaceContact,
  submitRecordingPlaceFeedback,
  getRecordingPlaceFeedback,
  type RecordingPlaceWithDistance,
  type RecordingPlaceFeedbackView,
} from "@/actions/recording-places";

export default function NearbyPlacesPage() {
  const t = useTranslations("instructorHub");
  const [places, setPlaces] = useState<RecordingPlaceWithDistance[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Contact / Feedback state
  const [revealedPlaceId, setRevealedPlaceId] = useState<string | null>(null);
  const [contactData, setContactData] = useState<Record<string, { phone: string | null; whatsapp: string | null; email: string | null }>>({});
  const [feedbackPlaceId, setFeedbackPlaceId] = useState<string | null>(null);
  const [feedbackList, setFeedbackList] = useState<Record<string, RecordingPlaceFeedbackView[]>>({});
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const loadPlaces = useCallback(async (lat?: number, lng?: number) => {
    try {
      const data = await getNearbyRecordingPlaces(lat, lng);
      setPlaces(data);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    isRecordingPlacesEnabled()
      .then((e) => {
        setEnabled(e);
        if (e) loadPlaces();
      })
      .catch(() => {});
  }, [loadPlaces]);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }
    setLocationLoading(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setLocationLoading(false);
        loadPlaces(loc.lat, loc.lng);
      },
      () => {
        setLocationError("Location access denied. Showing default order.");
        setLocationLoading(false);
        loadPlaces();
      },
      { timeout: 10000, enableHighAccuracy: false },
    );
  };

  const handleRevealContact = async (placeId: string) => {
    setError(null);
    const result = await revealRecordingPlaceContact(placeId);
    if (result.ok) {
      setContactData((prev) => ({
        ...prev,
        [placeId]: { phone: result.phone, whatsapp: result.whatsapp, email: result.email },
      }));
      setRevealedPlaceId(placeId);
      // Update local state to mark as contacted
      setPlaces((prev) =>
        prev?.map((p) => (p.id === placeId ? { ...p, hasContacted: true } : p)) ?? prev,
      );
    } else {
      setError(result.error);
    }
  };

  const openFeedback = async (placeId: string) => {
    setFeedbackPlaceId(placeId);
    setFeedbackRating(5);
    setFeedbackComment("");
    // Load existing feedback
    if (!feedbackList[placeId]) {
      try {
        const fb = await getRecordingPlaceFeedback(placeId);
        setFeedbackList((prev) => ({ ...prev, [placeId]: fb }));
      } catch {}
    }
  };

  const submitFeedback = async () => {
    if (!feedbackPlaceId) return;
    setSubmittingFeedback(true);
    setError(null);
    const result = await submitRecordingPlaceFeedback(feedbackPlaceId, feedbackRating, feedbackComment || undefined);
    setSubmittingFeedback(false);
    if (result.ok) {
      setFeedbackPlaceId(null);
      // Reload feedback list
      const fb = await getRecordingPlaceFeedback(feedbackPlaceId);
      setFeedbackList((prev) => ({ ...prev, [feedbackPlaceId]: fb }));
      // Update rating display
      setPlaces((prev) =>
        prev?.map((p) => {
          if (p.id !== feedbackPlaceId) return p;
          const allFb = [...(feedbackList[feedbackPlaceId] ?? []), { rating: feedbackRating }];
          const avg = allFb.reduce((s, f) => s + f.rating, 0) / allFb.length;
          return { ...p, averageRating: avg, feedbackCount: allFb.length };
        }) ?? prev,
      );
    } else {
      setError(result.error);
    }
  };

  if (!enabled) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Link
          href="/dashboard/instructor/hub"
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("backToHub")}
        </Link>
        <div className="text-center py-16 bg-surface border border-border rounded-2xl">
          <MapPin className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-muted">Recording Places feature is currently disabled.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <Link
        href="/dashboard/instructor/hub"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToHub")}
      </Link>

      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-hot/10 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-hot" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text">Nearby Recording Places</h1>
            <p className="text-sm text-text-muted">Find studios and venues to record your courses</p>
          </div>
        </div>
        {!userLocation && (
          <button
            onClick={requestLocation}
            disabled={locationLoading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
          >
            {locationLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Compass className="w-4 h-4" />
            )}
            {locationLoading ? "Detecting..." : "Detect My Location"}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">Dismiss</button>
        </div>
      )}

      {locationError && (
        <p className="text-xs text-warning mb-4">{locationError}</p>
      )}

      {!places && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {places && places.length === 0 && (
        <div className="text-center py-16 bg-surface border border-border rounded-2xl">
          <MapPin className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-muted">No recording places available yet.</p>
        </div>
      )}

      {/* Place Cards */}
      <div className="space-y-4">
        {places?.map((place) => (
          <div
            key={place.id}
            className="bg-surface border border-border rounded-xl p-5 hover:border-primary/30 transition-colors"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-text">{place.name}</h3>
                  {place.discountPercent != null && place.discountPercent > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-accent bg-accent/10 border border-accent/20 rounded-full px-2 py-0.5">
                      <Tag className="w-3 h-3" />
                      {place.discountPercent}% OFF
                    </span>
                  )}
                </div>
                <p className="text-sm text-text-muted mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {place.address}
                </p>
                {place.distance != null && (
                  <p className="text-xs text-primary mt-1">
                    {place.distance < 1
                      ? `${Math.round(place.distance * 1000)} m away`
                      : `${place.distance.toFixed(1)} km away`}
                  </p>
                )}
              </div>

              {/* Rating badge */}
              {place.averageRating != null && (
                <div className="flex items-center gap-1 px-2 py-1 bg-surface-muted border border-border rounded-lg shrink-0">
                  <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
                  <span className="text-xs font-medium text-text">{place.averageRating.toFixed(1)}</span>
                  <span className="text-[10px] text-text-muted">({place.feedbackCount})</span>
                </div>
              )}
            </div>

            {/* Facilities */}
            {place.facilities && (
              <div className="flex items-start gap-2 mb-3">
                <Wrench className="w-3.5 h-3.5 text-text-muted mt-0.5 shrink-0" />
                <p className="text-sm text-text-muted">{place.facilities}</p>
              </div>
            )}

            {/* Partnership Offer */}
            {place.partnershipOffer && (
              <div className="mb-3 p-2 bg-primary/5 border border-primary/20 rounded-lg">
                <p className="text-xs font-medium text-primary">{place.partnershipOffer}</p>
              </div>
            )}

            {/* Contact Section */}
            {place.hasContacted || revealedPlaceId === place.id ? (
              <div className="space-y-2 mt-3 pt-3 border-t border-border">
                <p className="text-xs font-medium text-text-muted uppercase tracking-wide">Contact Details</p>
                <div className="flex flex-wrap gap-2">
                  {contactData[place.id]?.phone && (
                    <a
                      href={`tel:${contactData[place.id].phone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-muted border border-border rounded-lg text-xs font-medium text-text hover:bg-surface transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {contactData[place.id].phone}
                    </a>
                  )}
                  {contactData[place.id]?.whatsapp && (
                    <a
                      href={`https://wa.me/${contactData[place.id].whatsapp!.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-lg text-xs font-medium text-green-700 hover:bg-green-100 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  )}
                  {contactData[place.id]?.email && (
                    <a
                      href={`mailto:${contactData[place.id].email}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-muted border border-border rounded-lg text-xs font-medium text-text hover:bg-surface transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {contactData[place.id].email}
                    </a>
                  )}
                </div>

                {/* Feedback Button */}
                <button
                  onClick={() => openFeedback(place.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary-light transition-colors mt-2"
                >
                  <Star className="w-3.5 h-3.5" />
                  {place.averageRating != null ? "View & Leave Feedback" : "Leave Feedback"}
                </button>
              </div>
            ) : (
              <button
                onClick={() => void handleRevealContact(place.id)}
                className="mt-3 w-full px-4 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 transition-colors"
              >
                Contact This Place
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Feedback Modal */}
      {feedbackPlaceId && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-lg my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">Feedback</h2>
              <button
                onClick={() => setFeedbackPlaceId(null)}
                className="p-1.5 rounded-lg hover:bg-surface-muted"
              >
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            {/* Rating Stars */}
            <div className="flex items-center gap-1 mb-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setFeedbackRating(star)}
                  className="p-0.5"
                >
                  <Star
                    className={`w-7 h-7 transition-colors ${
                      star <= feedbackRating
                        ? "text-yellow-500 fill-yellow-500"
                        : "text-text-muted"
                    }`}
                  />
                </button>
              ))}
              <span className="text-sm text-text-muted ml-2">{feedbackRating}/5</span>
            </div>

            <textarea
              value={feedbackComment}
              onChange={(e) => setFeedbackComment(e.target.value)}
              placeholder="Share your experience (optional)..."
              rows={3}
              className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none mb-4"
            />

            <div className="flex items-center justify-end gap-2 mb-6">
              <button
                onClick={() => setFeedbackPlaceId(null)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void submitFeedback()}
                disabled={submittingFeedback}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {submittingFeedback && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit Feedback
              </button>
            </div>

            {/* Existing Feedback */}
            {feedbackList[feedbackPlaceId] && feedbackList[feedbackPlaceId].length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-text mb-3">Previous Feedback</h3>
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {feedbackList[feedbackPlaceId].map((fb) => (
                    <div key={fb.id} className="bg-surface-muted rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= fb.rating ? "text-yellow-500 fill-yellow-500" : "text-text-muted"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-text-muted">{fb.userName}</span>
                        <span className="text-[10px] text-text-muted ml-auto">
                          {new Date(fb.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {fb.comment && (
                        <p className="text-xs text-text-muted">{fb.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
