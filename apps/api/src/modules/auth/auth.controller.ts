import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  changePasswordSchema,
  loginSchema,
  preferencesSchema,
  signatureSchema,
  type PreferencesInput,
  type SignatureInput,
  type ChangePasswordInput,
  type LoginInput,
  type MeDTO,
} from '@tmt/shared';
import type { Request, Response } from 'express';
import { AppConfig } from '../../config/app-config.js';
import {
  AllowPendingPasswordChange,
  TechnicianAllowed,
  ApiErrorCodes,
  Public,
  SessionOnly,
} from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { LoginRateLimitGuard } from '../../common/security/login-rate-limit.guard.js';
import type { AuthUser } from '../../common/types/auth.js';
import { imageType } from '../../common/http/image-type.js';
import { AuthService } from './auth.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  // Per-IP limit from LOGIN_RATE_LIMIT_PER_MIN.
  @UseGuards(LoginRateLimitGuard)
  @ApiErrorCodes('INVALID_CREDENTIALS', 'ACCOUNT_LOCKED', 'ACCOUNT_DISABLED', 'RATE_LIMITED')
  async login(
    @Body({ schema: loginSchema }) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeDTO> {
    const { me, session } = await this.auth.login(body, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.cookie(this.config.sessionCookieName, session.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.cookieSecure,
      expires: session.expiresAt,
    });
    return me;
  }

  @Public()
  @Post('logout')
  @TechnicianAllowed()
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(req.cookies?.[this.config.sessionCookieName] as string | undefined);
    res.clearCookie(this.config.sessionCookieName, { path: '/' });
  }

  @Get('me')
  @AllowPendingPasswordChange()
  @TechnicianAllowed()
  me(@CurrentUser() user: AuthUser): Promise<MeDTO> {
    return this.auth.me(user.id);
  }

  @Post('change-password')
  @HttpCode(204)
  @TechnicianAllowed()
  @SessionOnly()
  @AllowPendingPasswordChange()
  @ApiErrorCodes('WRONG_PASSWORD', 'SAME_PASSWORD')
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
    @Req() req: Request,
  ): Promise<void> {
    return this.auth.changePassword(user, body, req.sessionId);
  }

  /** The caller's signature picture (used for Make / Check / Approve). */
  @Get('me/signature')
  @ApiErrorCodes('SIGNATURE_NOT_FOUND')
  @ApiProduces('image/png')
  async signature(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const bytes = await this.auth.signature(user.id);
    res.set({
      'Content-Type': imageType(bytes),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(bytes);
  }

  /** Saves the caller's own preferences (Device under test view). */
  @Put('me/preferences')
  @HttpCode(204)
  savePreferences(
    @CurrentUser() user: AuthUser,
    @Body({ schema: preferencesSchema }) body: PreferencesInput,
  ): Promise<void> {
    return this.auth.savePreferences(user.id, body);
  }

  /** Saves the caller's signature: a PNG or JPEG data URL of at most 200 KB. */
  @Put('me/signature')
  @HttpCode(204)
  @ApiErrorCodes('BAD_SIGNATURE')
  saveSignature(
    @CurrentUser() user: AuthUser,
    @Body({ schema: signatureSchema }) body: SignatureInput,
  ): Promise<void> {
    return this.auth.saveSignature(user.id, body.image);
  }

  @Delete('me/signature')
  @HttpCode(204)
  deleteSignature(@CurrentUser() user: AuthUser): Promise<void> {
    return this.auth.saveSignature(user.id, null);
  }
}
