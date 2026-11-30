import type {
  Calendar,
  CalendarDetails,
  CalendarDetailsResponseDto,
  CalendarDto,
  CalendarVersionDto,
  CalendarVersionSummary,
  DoorComment,
  DoorCommentDto,
  DoorCountdown,
  DoorCountdownDto,
  DoorPreview,
  DoorPreviewDto,
  Member,
  MemberDto,
  OpenDoorContent,
  OpenDoorContentDto,
  OpenDoorOutput,
  OpenDoorResponseDto,
  RecipientCalendar,
  RecipientCalendarResponseDto,
  RecipientDoor,
  RecipientDoorDto,
} from '@b-calendar/contracts';
import type { HttpDtoMapper } from './shared.ports.js';

export class IsoHttpDtoMapper implements HttpDtoMapper {
  public calendar(calendar: Calendar): CalendarDto {
    return { ...calendar, createdAt: calendar.createdAt.toISOString() };
  }

  public calendarDetails(details: CalendarDetails): CalendarDetailsResponseDto {
    return {
      calendar: this.calendar(details.calendar),
      doors: details.doors.map((door) => this.doorPreview(door)),
      members: details.members.map((member) => this.member(member)),
      unpublishedChanges: details.unpublishedChanges,
      versions: details.versions.map((version) => this.calendarVersion(version)),
      subscriberCount: details.subscriberCount,
    };
  }

  public comment(comment: DoorComment): DoorCommentDto {
    return {
      id: comment.id,
      author: comment.author,
      role: comment.role === 'member' ? 'recipient' : comment.role,
      memberId: comment.memberId,
      text: comment.text,
      createdAt: comment.createdAt.toISOString(),
      editedAt: comment.editedAt?.toISOString() ?? null,
      gifUrl: comment.gifUrl,
    };
  }

  public member(member: Member): MemberDto {
    return {
      id: member.id,
      name: member.name,
      key: member.key,
      group: member.group,
      addedAt: member.addedAt.toISOString(),
    };
  }

  public calendarVersion(version: CalendarVersionSummary): CalendarVersionDto {
    return { ...version, publishedAt: version.publishedAt.toISOString() };
  }

  public recipientCalendar(calendar: RecipientCalendar): RecipientCalendarResponseDto {
    return {
      ...calendar,
      role: calendar.viewer === 'member' ? 'recipient' : 'follower',
      recipientName: calendar.name ?? '',
      now: calendar.now.toISOString(),
      doors: calendar.doors.map((door) => this.recipientDoor(door)),
    };
  }

  public openDoor(output: OpenDoorOutput): OpenDoorResponseDto {
    return {
      number: output.number,
      opensAt: output.opensAt.toISOString(),
      content: this.content(output.content),
    };
  }

  public doorPreview(door: DoorPreview): DoorPreviewDto {
    return {
      id: door.id,
      number: door.number,
      opensAt: door.opensAt.toISOString(),
      opensOn: door.opensOn,
      openTime: door.openTime,
      featured: door.featured,
      hidden: door.hidden,
      content: { ...door.content, countdown: this.countdown(door.content.countdown) },
      link: door.link,
      notification: door.notification,
      notifiedAt: door.notifiedAt?.toISOString() ?? null,
      openings: door.openings.map((opening) => ({
        memberId: opening.memberId,
        openedAt: opening.openedAt.toISOString(),
      })),
      activity: door.activity,
      maker: door.maker,
    };
  }

  private recipientDoor(door: RecipientDoor): RecipientDoorDto {
    if (door.state === 'opened') {
      return { ...door, opensAt: door.opensAt.toISOString(), content: this.content(door.content) };
    }
    return {
      state: door.state,
      number: door.number,
      opensAt: door.opensAt.toISOString(),
      featured: door.featured,
    };
  }

  private content(content: OpenDoorContent): OpenDoorContentDto {
    return { ...content, countdown: this.countdown(content.countdown) };
  }

  private countdown(countdown: DoorCountdown | null): DoorCountdownDto | null {
    return countdown === null ? null : { to: countdown.to.toISOString(), label: countdown.label };
  }
}
