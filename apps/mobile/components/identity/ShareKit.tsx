import React, { useRef, useState } from 'react';
import { Modal, NativeModules, Platform, Pressable, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Copy, Image as ImageIcon, QrCode as QrIcon, Send, X } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Press, Sheet, T } from '../ui';
import { toast } from '../Toast';
import { IdCard, type IdCardData } from './IdCard';
import { QrCode } from './QrCode';

/** Picture sharing needs the native modules from the next app build; until then the option is hidden instead of crashing. */
const canShareImage = Platform.OS !== 'web' && !!NativeModules.RNViewShot && !!requireOptionalNativeModule('ExpoSharing');

function Row({ icon, title, body, onPress }: { icon: React.ReactNode; title: string; body: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} feedback="tap" accessibilityRole="button" accessibilityLabel={title}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600} style={{ fontSize: 16 }}>{title}</T>
        <T v="caption" color={colors.textSubtle}>{body}</T>
      </View>
    </Press>
  );
}

/**
 * Share kit for a work card: send the link (WhatsApp or any app), share the card as a picture (for Status),
 * show a big QR for someone standing in front of you, or copy the link.
 */
export function ShareKit({ visible, onClose, card, link, title = 'Share your card', mine = true }: { visible: boolean; onClose: () => void; card: IdCardData; link: string; title?: string; mine?: boolean }) {
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const [qr, setQr] = useState(false);
  const message = `${card.name}, ${card.work}${card.area ? ` in ${card.area}` : ''}.\n${card.idNumber}\n${mine ? 'See my work card' : 'Found on help'}: ${link}`;

  const sendLink = () => { onClose(); void Share.share({ message }).catch(() => undefined); };
  const copy = async () => { await Clipboard.setStringAsync(link); feel.success(); toast.success('Link copied'); onClose(); };
  const sharePicture = async () => {
    try {
      const { captureRef } = await import('react-native-view-shot');
      const Sharing = await import('expo-sharing');
      const uri = await captureRef(cardRef as never, { format: 'png', quality: 1, result: 'tmpfile' });
      onClose();
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your work card' });
    } catch {
      toast.error("Couldn't make the picture. Send the link instead.");
    }
  };

  return (
    <>
      <Sheet visible={visible} onClose={onClose} title={title}>
        <View style={{ alignItems: 'center', paddingBottom: 8 }}>
          {/* Captured as the picture: a little chalk margin so it looks finished on WhatsApp Status. */}
          <View ref={cardRef} collapsable={false} style={{ padding: 14, backgroundColor: colors.bg, borderRadius: 24 }}>
            <IdCard data={{ ...card, link }} width={300} />
          </View>
        </View>
        <Row icon={<Send size={20} color={colors.ink} />} title="Send link" body="WhatsApp, SMS or any app. Opens your page." onPress={sendLink} />
        {canShareImage ? <Row icon={<ImageIcon size={20} color={colors.ink} />} title="Share as picture" body={mine ? "Put your card on your WhatsApp Status." : "Send the card as a picture."} onPress={() => void sharePicture()} /> : null}
        <Row icon={<QrIcon size={20} color={colors.ink} />} title="Show QR code" body={mine ? "Someone near you scans it to open your page." : "Let someone scan it from your phone."} onPress={() => { feel.nav(); setQr(true); }} />
        <Row icon={<Copy size={20} color={colors.ink} />} title="Copy link" body={link.replace(/^https?:\/\//, '')} onPress={() => void copy()} />
      </Sheet>

      <Modal visible={qr} transparent animationType="fade" onRequestClose={() => setQr(false)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 22 }}>
          <Pressable onPress={() => setQr(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} style={{ position: 'absolute', top: 52, right: 24 }}>
            <X size={26} color="#fff" />
          </Pressable>
          <T display weight={700} color="#fff" align="center" style={{ fontSize: 24, lineHeight: 30 }}>{card.name}</T>
          <View style={{ padding: 18, backgroundColor: '#fff', borderRadius: 24 }}>
            <QrCode value={link} size={240} />
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T weight={600} color="#FFC56B" style={{ fontSize: 16 }}>{card.work}</T>
            <T display weight={600} color="#F5EFE6" style={{ fontSize: 18, letterSpacing: 1.6 }}>{card.idNumber}</T>
            <T color="#BDB3A4" align="center" style={{ fontSize: 14, marginTop: 6 }}>{mine ? "Scan with any phone camera to open my page" : "Scan with any phone camera to open this page"}</T>
          </View>
        </View>
      </Modal>
    </>
  );
}
