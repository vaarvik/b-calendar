import { MemberGroupSchema } from '@b-calendar/contracts';
import type {
  InputValidator,
  Member,
  MemberReader,
  MemberWriter,
  SetMemberGroup,
  SetMemberGroupInput,
} from '@b-calendar/contracts';

export class SetMemberGroupUseCase implements SetMemberGroup {
  public constructor(
    private readonly reader: MemberReader,
    private readonly writer: MemberWriter,
    private readonly validator: InputValidator,
  ) {}

  public async execute(input: SetMemberGroupInput): Promise<Member> {
    const group = this.validator.validate(MemberGroupSchema, input.group);
    const member = { ...(await this.reader.getById(input.memberId)), group };
    await this.writer.save(member);
    return member;
  }
}
