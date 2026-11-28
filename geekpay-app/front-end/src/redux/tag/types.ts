export interface ITag {
	id: string
	title: string
	inputValue?: string;
}

export interface ITagState {
	isTagLoading: boolean
	currentTag?: ITag
}
