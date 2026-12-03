import React, { useState, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { styles } from '../styles';
import PayPalDonateModal from '../components/PayPalDonateModal';

const STORAGE_KEY = '@korean_notes_data';

// --- Configuración Dinámica para Groq ---
const getGroqConfig = () => {
  const extra = Constants.expoConfig?.extra || {};

  const apiKey = (extra.EXPO_PUBLIC_GROQ_API_KEY || process.env.EXPO_PUBLIC_GROQ_API_KEY || '').trim();
  const model = (
    extra.EXPO_PUBLIC_GROQ_MODEL ||
    process.env.EXPO_PUBLIC_GROQ_MODEL ||
    'qwen/qwen3.8-27b'
  ).trim();

  return { apiKey, model };
};

export default function HomeScreen() {
  const [inputWord, setInputWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastSaved, setLastSaved] = useState<any | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  const [modalVisible, setModalVisible] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalType, setModalType] = useState<'success' | 'error'>('success');

  const [donateModalVisible, setDonateModalVisible] = useState(false);

  const showAlert = (title: string, message: string, type: 'success' | 'error') => {
    setModalTitle(title);
    setModalMessage(message);
    setModalType(type);
    setModalVisible(true);
  };

  const triggerLastSavedAnimation = (data: any) => {
    setLastSaved(data);
    fadeAnim.setValue(0);

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }).start(() => {
        setLastSaved(null);
      });
    }, 8000);
  };

  const getFriendlyErrorMessage = (errorMsg: string): string => {
    const lower = errorMsg.toLowerCase();
    if (lower.includes('network') || lower.includes('fetch') || lower.includes('failed to fetch')) {
      return 'No pudimos conectarnos a la red. Por favor, revisa tu conexión a internet e inténtalo nuevamente.';
    }
    if (lower.includes('rate limit') || lower.includes('429')) {
      return 'El servicio está procesando muchas solicitudes. Espera unos segundos e inténtalo de nuevo.';
    }
    return 'No pudimos procesar tu nota en este momento. Por favor, inténtalo de nuevo en unos instantes.';
  };

  const handleSaveWord = async () => {
    const cleanInput = inputWord.trim();
    if (!cleanInput) {
      showAlert('Campo vacío', 'Escribe una palabra o frase en coreano para organizar.', 'error');
      return;
    }

    const { apiKey, model } = getGroqConfig();
    if (!apiKey) {
      showAlert(
        'Servicio no disponible',
        'No pudimos conectar con el servicio de organización en este momento. Inténtalo más tarde.',
        'error'
      );
      return;
    }

    setLoading(true);
    Keyboard.dismiss();

    const prompt = `
      Analiza la siguiente palabra, frase o nota de coreano: "${cleanInput}".
      Clasifícala en una categoría temática adecuada en Español (por ejemplo: Comida, Verbos, Saludos, Viajes, Gramática, etc.).
      Asigna también un único emoji representativo para ese tema (por ejemplo 👋 para Saludos, 🍔 para Comida). Si no hay un emoji claro, déjalo en blanco.
      Para la "pronunciacion", redacta una guía completa, ordenada y estructurada que incluya obligatoriamente:
1. La romanización y pronunciación de la palabra principal de forma fluida y continua entre paréntesis.
2. La romanización y pronunciación de la oración o frase de ejemplo completa de forma fluida y continua entre paréntesis.
3. Breves tips de fonética, reglas de 받침 (batchim) o aclaraciones útiles si aplican.
      Escríbelo de forma muy clara indicando a qué corresponde cada una.

      Devuelve la respuesta estrictamente en formato JSON plano con las siguientes llaves exactas y sin texto adicional ni bloques de código markdown:
      {
        "tema": "Nombre del tema",
        "emoji": "Emoji representativo o vacío",
        "palabraCoreana": "La palabra o frase en hangul (coreano)",
        "significado": "Significado en español",
        "fraseEjemplo": "Oración corta de ejemplo en coreano usando la palabra",
        "significadoFrase": "Traducción de la frase al español",
        "pronunciacion": "Guía detallada explicando la romanización y pronunciación tanto de la palabra como de la frase de ejemplo"
      }
    `;

    const maxRetries = 6;
    let attempt = 0;
    let success = false;
    let lastError: any = null;

    while (attempt < maxRetries && !success) {
      try {
        attempt++;

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: model,
            messages: [
              {
                role: 'system',
                content:
                  'Eres un asistente experto en coreano que responde únicamente en formato JSON plano sin bloques de código adicionales.',
              },
              { role: 'user', content: prompt },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.3,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error?.message || 'Error de conexión');
        }

        const textResponse = data.choices?.[0]?.message?.content;
        if (!textResponse) throw new Error('Respuesta no válida');

        const cleanedJsonString = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
        const parsedData = JSON.parse(cleanedJsonString);

        const existingDataJSON = await AsyncStorage.getItem(STORAGE_KEY);
        const existingData = existingDataJSON ? JSON.parse(existingDataJSON) : [];

        const palabraNueva = parsedData.palabraCoreana.trim().toLowerCase();
        const yaExiste = existingData.some(
          (nota: any) => nota.palabraCoreana.trim().toLowerCase() === palabraNueva
        );

        if (yaExiste) {
          showAlert(
            'Palabra duplicada',
            `"${parsedData.palabraCoreana}" ya está guardada en tus notas.`,
            'error'
          );
          setLoading(false);
          return;
        }

        const newData = [parsedData, ...existingData];
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newData));

        setInputWord('');
        triggerLastSavedAnimation(parsedData);
        showAlert('¡Guardado!', 'Palabra organizada y guardada correctamente.', 'success');

        success = true;
      } catch (error: any) {
        lastError = error;
        console.warn(`Intento ${attempt} fallido en Korean-Notes. Reintentando...`);

        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    }

    if (!success) {
      console.error('Error tras 6 intentos:', lastError);
      const friendlyMsg = getFriendlyErrorMessage(lastError?.message || '');
      showAlert('¡Ups!', friendlyMsg, 'error');
    }

    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inner}>
            <Text style={styles.title}>Korean Notes 🇰🇷</Text>

            <TouchableOpacity
              onPress={() => setDonateModalVisible(true)}
              style={{
                alignSelf: 'center',
                backgroundColor: '#181818',
                borderWidth: 1,
                borderColor: '#333',
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 20,
                marginTop: 6,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: '#2ecc71', fontWeight: 'bold', fontSize: 13 }}>
                ☕ Apoyar
              </Text>
            </TouchableOpacity>

            <Text style={styles.subtitle}>
              Escribe una palabra, verbo o frase en coreano. La IA la clasificará automáticamente en tu
              libreta.
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Ejemplo: '안녕하세요' o '저는 학생이에요'"
              placeholderTextColor="#666"
              value={inputWord}
              onChangeText={setInputWord}
              multiline
            />

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSaveWord}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Organizar con IA</Text>
              )}
            </TouchableOpacity>

            {lastSaved && (
              <Animated.View style={[styles.card, { marginTop: 24, opacity: fadeAnim }]}>
                <Text style={styles.cardTitle}>
                  {lastSaved.emoji} {lastSaved.tema} — Recién agregada
                </Text>
                <Text style={styles.koreanText}>{lastSaved.palabraCoreana}</Text>
                <Text style={styles.translationText}>{lastSaved.significado}</Text>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>

      <PayPalDonateModal
        visible={donateModalVisible}
        onClose={() => setDonateModalVisible(false)}
        onSuccessThanks={(amount) =>
          showAlert(
            '¡Muchas gracias! 🎉',
            `¡Gracias por apoyar Korean Notes con tu aporte de $${amount}!`,
            'success'
          )
        }
      />

      <Modal transparent={true} visible={modalVisible} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text
              style={[
                styles.modalTitle,
                { color: modalType === 'success' ? '#2ecc71' : '#e74c3c' },
              ]}
            >
              {modalTitle}
            </Text>
            <Text style={styles.modalMessage}>{modalMessage}</Text>
            <TouchableOpacity
              style={[
                styles.modalButton,
                { backgroundColor: modalType === 'success' ? '#2ecc71' : '#e74c3c' },
              ]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalButtonText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}