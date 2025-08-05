import axios from 'axios';

export const autoTagImage = async (imageUrl) => {
  const prompt = `Identify the clothing type, primary color, season (summer, winter, etc.), and possible tags (casual, formal, etc.) for the clothing item in this image: ${imageUrl}`;

  const response = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4-vision-preview',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
            },
            {
              type: 'image_url',
              image_url: { url: imageUrl },
            },
          ],
        },
      ],
      max_tokens: 100,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer YOUR_OPENAI_API_KEY`,
      },
    }
  );

  // You may want to parse the response to extract structured data
  const aiResponse = response.data.choices[0].message.content;
  console.log('AI Tags:', aiResponse);
  return aiResponse;
};