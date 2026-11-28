import config from 'config';

import Mailgun, { Interfaces } from 'mailgun.js';
import NodeFormData from 'form-data';
import { MailgunMessageData } from 'mailgun.js/Types/Messages';
import { addOrSubtractDays } from '../utils/helpers';

import { ProtocolEnumType } from '../entities/model.entity';
import type User from '../entities/user.entity';

export const generateUrl = (path: string) => `${config.get<string>('origin')}/${path}`;

export default class Email {
  firstName: string;
  to: string;
  surname: string;
  teamName: string;
  domain: string;

  client: Interfaces.IMailgunClient;
  msgData: MailgunMessageData;

  constructor(
    public user: User,
    public content: string,
    public template: string,
    public options?: any,
  ) {
    this.firstName = user.name && user.name?.trim() !== ''
      ? user.name
      : user.email?.split('@')?.at(0) ?? '';
    this.surname = user.surname ?? '';
    this.teamName = user.team?.name ?? user.name ?? '';
    this.to = user.email;
    this.domain = config.get<string>('mailgunDomain');

    this.msgData = {
      from: `${config.get('fromTitle')} <${config.get('fromEmail')}>`,
      template: '',
    }

    this.client = new Mailgun(NodeFormData).client({
      username: 'api',
      key: config.get<string>('mailgunApiKey'),
      url: `https://${config.get<string>('mailgunHost')}`,
    });
  }

  async sendWelcome() {
    const customMsgData: any = {
      template: this.template,
      'v:url': generateUrl(''),
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
    };
    await this.send('Welcome to GeekPay!', customMsgData)
      .catch(err => {
        console.error(err);
      });
  }

  async sendVerificationCode() {
    const customMsgData: any = {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:url': this.content,
    };
    await this.send('GeekPay: verificate your account', customMsgData);
  }

  async sendInvitationWasAccepted() {
    await this.send('GeekPay: contractor accepted invitation', {
      template: this.template,
      'v:email': this.to,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:link': generateUrl(''),
    })
      .then(res => {
        console.log(res);
      })
      .catch(err => {
        console.error(err);
      });
  }

  async sendInviteLink(companyUser: User) {
    await this.send('Register in GeekPay!', {
      template: this.template,
      'v:companyName': companyUser.team?.name ?? companyUser.name ?? '',
      'v:companyEmail': companyUser.email,
      'v:link': this.content,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendPasswordResetToken() {
    const customMsgData: any = {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:url': this.content,
    };
    await this.send('GeekPay: password reset', customMsgData)
      .catch(err => {
        console.error(err);
      });
  }

  async sendInvoiceReadyForWithdraw(protocol: ProtocolEnumType) {
    let protocolSpecificNote = [ProtocolEnumType.TRON, ProtocolEnumType.ETH].includes(protocol)
      ? `We kindly ask you to have at least ${protocol === ProtocolEnumType.TRON ? '50 TRX' : '0.008 ETH'} available on your wallet to be able to withdraw your funds.`
      : 'Please ensure that you have enough protocol native currency on your wallet in order to pay gas fees.';

    if (protocol === ProtocolEnumType.ETH) {
      protocolSpecificNote += ' ETH recently became a luxury network, so please expect extremely high gas fees.';
    }

    await this.send('GeekPay: funds are available for withdrawal', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:email': this.to,
      'v:link': this.content,
      'v:protocol_specific_note': protocolSpecificNote,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendInvoicePaidDirectly() {
    await this.send('GeekPay: funds were transferred to your wallet', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:email': this.to,
      'v:link': this.content,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendInvoiceRejected(comment: string) {
    await this.send('GeekPay: payment request was rejected', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:email': this.to,
      'v:link': this.content,
      'v:comment': comment,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendContractorWalletConnected(contractor: User) {
    await this.send('GeekPay: contractor wallet connected', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:companyName': this.teamName,
      'v:link': this.content,
      'v:contractor': `${contractor.name} ${contractor.surname}`,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendConnectWalletForContractor(clientName: string, protocol: string) {
    await this.send('GeekPay: connect your wallet to receive payment', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:email': this.to,
      'v:link': this.content,
      'v:clientName': clientName,
      'v:protocol': protocol,
    })
      .catch(err => {
        console.error(err);
      });
  }

  async sendContractorWithdrawReminder() {
    return this.send('GeekPay: reminder about funds available for withdrawal', {
      template: this.template,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:email': this.to,
      'v:link': this.content,
    });
  }

  async scheduleFollowUpAfterRegistration() {
    void this.send('Hello from GeekPay', {
      template: this.template,
      'v:email': this.to,
      'v:firstname': this.firstName,
      'v:surname': this.surname,
      'v:link': generateUrl(''),
      'o:deliverytime': addOrSubtractDays(new Date(), 1, true).toUTCString().replace('GMT', '+0000'),
    })
      .then(res => {
        console.log(res);
      })
      .catch(err => {
        console.error(err);
      });
  }

  private async send(subject: string, customMsgData?: MailgunMessageData) {
    const to = this.options?.email_receiver || this.to;

    if (!to) {
      console.log('[email]', 'Email not send - no recipient provided');

      return false;
    }

    if (!customMsgData?.template) {
      console.log('[email]', 'Email not send - no template provided');

      return false;
    }

    const msgData: MailgunMessageData = {
      to,
      subject,
      ...this.msgData,
      ...customMsgData,
    };

    if (config.get<string>('env') === 'production') {
      const result = await this.client.messages.create(
        this.domain,
        msgData,
      );
    } else {
      console.log('[email]', msgData);

      return true;
    }
  }
}
