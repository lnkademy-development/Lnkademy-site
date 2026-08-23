"use client";

import { useEffect, useState } from "react";
import {
  getPublicAnnouncementBarSettings,
  getPublicActiveAnnouncements,
  type PublicBarSettings,
  type PublicAnnouncement,
} from "@/actions/announcements";
import { AnnouncementBar } from "./announcement-bar";
import { SiteAnnouncementPopup } from "./site-announcement-popup";

export function AnnouncementsLayer() {
  const [barSettings, setBarSettings] = useState<PublicBarSettings>({
    enabled: false,
    text: "",
  });
  const [popupAnnouncements, setPopupAnnouncements] = useState<
    PublicAnnouncement[]
  >([]);

  useEffect(() => {
    getPublicAnnouncementBarSettings()
      .then(setBarSettings)
      .catch(() => {});
    getPublicActiveAnnouncements()
      .then(setPopupAnnouncements)
      .catch(() => {});
  }, []);

  return (
    <>
      <AnnouncementBar settings={barSettings} />
      <SiteAnnouncementPopup announcements={popupAnnouncements} />
    </>
  );
}
