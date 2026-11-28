import { WebClient } from '@slack/web-api';
import config from 'config';

export default class SlackNotifier {
  private readonly client: WebClient;
  private readonly channel: string;

  constructor(token: string = config.get('slackToken'), channel: string = config.get('slackNotificationChannel')) {
    this.client = new WebClient(token);
    this.channel = channel;
  }

  async sendNotification(message: string) {
    try {
      await this.client.chat.postMessage({
        channel: this.channel,
        text: message,
      });
    } catch (error) {
      console.error(`Failed to send slack message: ${error}`);
    }
  }
}
