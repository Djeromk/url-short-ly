import {
	Entity,
	Column,
	PrimaryGeneratedColumn,
	CreateDateColumn,
	ManyToOne,
	JoinColumn,
  } from 'typeorm';
  import { Url } from './url.entity';

  @Entity('url_clicks')
  export class UrlClick {
	@PrimaryGeneratedColumn()
	id: number;

	@ManyToOne(() => Url, { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'url_id' })
	url: Url;

	@Column({type: 'varchar', nullable: true })
	country: string | null;

	@Column({type: 'varchar', nullable: true })
	city: string | null;

	@Column({type: 'varchar', nullable: true })
	device: string | null;

	@Column({type: 'varchar', nullable: true })
	browser: string | null;

	@Column({type: 'varchar', nullable: true })
	referrer: string | null;

	@Column({type: 'varchar', nullable: true })
	ip: string | null;

	@Column({type: 'varchar', nullable: true })
	os: string | null;

	@CreateDateColumn()
	createdAt: Date;
  }
