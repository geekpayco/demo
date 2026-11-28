import React, { useEffect, useState } from 'react'

import { selectInvoice } from 'redux/invoice/selectors'
import { useDispatch, useSelector } from 'react-redux'
import { Section } from 'share'
import {
	AddOutlined,
	AttachFile,
} from '@mui/icons-material'
import { ExtFile, FileCard, FileInputButton } from '@files-ui/react'
import app_config from 'config/app_config'
import { AUTH } from 'constants/localStorageKeys'
import {
	deleteInvoiceDocumentRequest,
	downloadInvoiceDocumentRequest,
} from 'redux/invoice/reducer'

import './index.scss'

type UploadedFilesMapping = Record<string | number, string>
type DownloadedFilesMapping = Record<string | number, boolean>

const InvoiceAttachments: React.FC = () => {
	const dispatch = useDispatch()

	const {
		currentInvoice,
	} = useSelector(selectInvoice)

	const [extFiles, setExtFiles] = useState<ExtFile[]>([]);
	const [uploadedFilesMapping, setUploadedFilesMapping] = useState<UploadedFilesMapping>({});
	const [downloadedFilesMapping, setDownloadedFilesMapping] = useState<DownloadedFilesMapping>({});

	const updateFiles = (files: ExtFile[]) => {
		setExtFiles(files)
	}

	const getDocumentId = (id: ExtFile['id']) => typeof id === 'string'
		? id
		: uploadedFilesMapping[id ?? '']

	const handleFinish = (uploadedFiles: ExtFile[]) => {
		const mapping: UploadedFilesMapping = {}

		uploadedFiles.forEach((uFile) => {
			if (uFile.id && uFile.serverResponse?.payload.id) {
				mapping[uFile.id] = uFile.serverResponse?.payload.id
			}
		})

		setUploadedFilesMapping((oldMapping) => ({
			...oldMapping,
			...mapping
		}))
	}

	const afterDownload = (documentId: string) => {
		setDownloadedFilesMapping((oldMapping) => ({
			...oldMapping,
			...{
				[documentId]: false
			}
		}))
	}

	const onDelete = (id: ExtFile['id']) => {
		setExtFiles(extFiles.filter((x) => x.id !== id))

		const documentId = getDocumentId(id)

		if (documentId) {
			dispatch(
				deleteInvoiceDocumentRequest({
					id: documentId,
					invoiceId: currentInvoice.id,
				})
			)
		}

		if (id && uploadedFilesMapping[id]) {
			const mapping = { ...uploadedFilesMapping }

			delete mapping[id]

			setUploadedFilesMapping(mapping)
		}
	}

	const onDownload = (file: ExtFile) => {
		const documentId = getDocumentId(file.id)

		if (!documentId) return

		setDownloadedFilesMapping((oldMapping) => ({
			...oldMapping,
			...{
				[documentId]: true
			}
		}))

		dispatch(
			downloadInvoiceDocumentRequest({
				id: documentId,
				name: file.name,
				invoiceId: currentInvoice.id,
				callback: afterDownload
			})
		)
	}

	useEffect(() => {
		if (currentInvoice.documents) {
			setExtFiles(currentInvoice.documents)
		}
	}, [currentInvoice.documents])

	return (
		<Section className="right-bars__bar attachments m-b">
			<div className="flex align-items-center space-between">
				<p className="flex align-items-center">
					<AttachFile
						shapeRendering="geometricPrecision"
						className="text-semi-dark m-r-quarter"
					/>
					Attachments
				</p>
				<FileInputButton
					onChange={updateFiles}
					value={extFiles}
					color="#111012"
					variant="text"
					className="MuiButtonBase-root MuiButton-root MuiButton-text cursor-pointer"
					resetStyles
					disableRipple
					maxFiles={5}
					maxFileSize={5 * 1024 * 1024}
					onUploadFinish={handleFinish}
					uploadConfig={{
						url: `${app_config.env.REACT_APP_BASE_URL}/${app_config.services.uploadInvoiceDocument}`,
						headers: {
							Authorization: `Bearer ${localStorage.getItem(AUTH)}`,
							Invoice: currentInvoice.id,
						},
						autoUpload: true,
						cleanOnUpload: true,
					}}
				>
				<span className="flex justify-center align-items-center text-small text-semi-bold">
					Attach file
					<AddOutlined
						shapeRendering="geometricPrecision"
						className="m-l-quarter"
					/>
				</span>
				</FileInputButton>
			</div>
			<div className="documents-container">
				{extFiles.map((file) => {
					const documentId = getDocumentId(file.id)
					const isDownloading = downloadedFilesMapping[documentId ?? ''] || false

					return (
						<FileCard
							{...file}
							className="m-t-half"
							key={file.id}
							uploadStatus={isDownloading ? 'preparing' : file.uploadStatus}
							uploadMessage={undefined}
							onDelete={() => onDelete(file.id)}
							onClick={() => onDownload(file)}
							onDownload={() => onDownload(file)}
							alwaysActive
						/>
					)
				})}
			</div>
		</Section>
	)
}

export default InvoiceAttachments
