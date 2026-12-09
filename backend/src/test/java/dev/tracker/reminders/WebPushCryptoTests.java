package dev.tracker.reminders;

import static dev.tracker.reminders.WebPushCrypto.base64Url;
import static org.assertj.core.api.Assertions.assertThat;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import java.time.Instant;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class WebPushCryptoTests {

    /** RFC 8291, Appendix A. */
    @Test
    void matchesTheRfcExample() throws Exception {
        byte[] uaPublic = base64Url("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4");
        byte[] auth = base64Url("BTBZMqHH6r4Tts7J_aSIgg");
        KeyPair as = new KeyPair(
                WebPushCrypto.publicKey(base64Url("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8")),
                WebPushCrypto.privateKey(base64Url("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")));
        byte[] salt = base64Url("DGv6ra1nlYgDCS1FRnbzlw");
        byte[] out = WebPushCrypto.encrypt("When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
                uaPublic, auth, as, salt);
        assertThat(base64Url(out)).isEqualTo(
                "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
    }

    /** What a phone does with the message: it must get the text back. */
    @Test
    void aSubscriberCanDecryptIt() throws Exception {
        KeyPair ua = WebPushCrypto.newKeyPair();
        byte[] uaPublic = WebPushCrypto.raw((ECPublicKey) ua.getPublic());
        byte[] auth = new byte[16];
        Arrays.fill(auth, (byte) 7);
        byte[] msg = WebPushCrypto.encrypt("{\"hi\":1}".getBytes(StandardCharsets.UTF_8), uaPublic, auth);

        ByteBuffer in = ByteBuffer.wrap(msg);
        byte[] salt = new byte[16];
        in.get(salt);
        assertThat(in.getInt()).isEqualTo(4096);
        byte[] asPublic = new byte[in.get()];
        in.get(asPublic);
        byte[] cipherText = new byte[in.remaining()];
        in.get(cipherText);

        KeyAgreement ka = KeyAgreement.getInstance("ECDH");
        ka.init(ua.getPrivate());
        ka.doPhase(WebPushCrypto.publicKey(asPublic), true);
        byte[] prkKey = WebPushCrypto.hmac(auth, ka.generateSecret());
        byte[] ikm = WebPushCrypto.hmac(prkKey, WebPushCrypto.concat(
                "WebPush: info\0".getBytes(StandardCharsets.US_ASCII), uaPublic, asPublic, new byte[] {1}));
        byte[] prk = WebPushCrypto.hmac(salt, ikm);
        byte[] cek = Arrays.copyOf(WebPushCrypto.hmac(prk, "Content-Encoding: aes128gcm\0\1".getBytes(StandardCharsets.US_ASCII)), 16);
        byte[] nonce = Arrays.copyOf(WebPushCrypto.hmac(prk, "Content-Encoding: nonce\0\1".getBytes(StandardCharsets.US_ASCII)), 12);
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] plain = aes.doFinal(cipherText);

        assertThat(plain[plain.length - 1]).isEqualTo((byte) 2);
        assertThat(new String(plain, 0, plain.length - 1, StandardCharsets.UTF_8)).isEqualTo("{\"hi\":1}");
    }

    @Test
    void signsAVapidTokenForThePushServiceOrigin() throws Exception {
        KeyPair server = WebPushCrypto.newKeyPair();
        byte[] pub = WebPushCrypto.raw((ECPublicKey) server.getPublic());
        String header = WebPushCrypto.vapidAuthorization("https://web.push.apple.com/abc?x=1", "https://me.github.io",
                Instant.ofEpochSecond(1_800_000_000L),
                (java.security.interfaces.ECPrivateKey) server.getPrivate(), pub);

        assertThat(header).startsWith("vapid t=").endsWith(", k=" + base64Url(pub));
        String jwt = header.substring("vapid t=".length(), header.indexOf(", k="));
        String[] parts = jwt.split("\\.");
        assertThat(new String(base64Url(parts[1]), StandardCharsets.UTF_8))
                .isEqualTo("{\"aud\":\"https://web.push.apple.com\",\"exp\":1800000000,\"sub\":\"https://me.github.io\"}");
        Signature es256 = Signature.getInstance("SHA256withECDSAinP1363Format");
        es256.initVerify(server.getPublic());
        es256.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
        assertThat(es256.verify(base64Url(parts[2]))).isTrue();
    }
}
