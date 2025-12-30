define(function (require) {
	var $ = require('jquery'),
		_ = require('lodash'),
		monster = require('monster');

	var noMatchCallflowId = '';
	var menuId = '';
	var pinMediaId = '';
	var blockedMediaId = '';
	var miscSettings = {};
	var hideAdd = {};

	var app = {
		requests: {},

		subscribe: {
			'callflows.fetchActions': 'outboundRestrictionsDefineActions',
			'callflows.outboundrestrictions.edit': 'outboundRestrictionsEdit',
			'callflows.outboundrestrictions.submoduleButtons': 'outboundRestrictionsSubmoduleButtons'
		},

		/* -----------------------------
		 * Register entity into dt-callflows
		 * ----------------------------- */
		outboundRestrictionsDefineActions: function (args) {
			var self = this,
				actions = args.actions;

			hideAdd = args.hideAdd || {};
			miscSettings = args.miscSettings || {};

			$.extend(actions, {
				'outboundrestrictions': {
					name: self.i18n.active().callflows.outbound_restrictions.title,
					module: 'outboundrestrictions',

					listEntities: function (callback) {
						self.callApi({
							resource: 'callflow.list',
							data: {
								accountId: self.accountId,
								filters: {
									'filter_type': 'callRestriction',
									paginate: false,
									fields: ['id', 'name', 'numbers', 'patterns', 'flow', 'modules', 'ui_metadata']
								}
							},
							success: function (data) {
								// Enrich entities (optional but useful for search/formatting)
								var list = data.data || [];
								list = _.map(list, function (entity) {
									var restriction = self.parseCallflowToRestriction(entity);
									entity.restriction_type = restriction.action;
									entity.time_based = restriction.use_time_restriction;
									return entity;
								});

								callback && callback(list);
							},
							error: function () {
								callback && callback([]);
							}
						});
					},

					editEntity: 'callflows.outboundrestrictions.edit'
				}
			});
		},

		/* -----------------------------
		 * Main editor entry
		 * ----------------------------- */
		outboundRestrictionsEdit: function (args) {
			var self = this,
				id = _.get(args, 'data.id'),
				target = args.target,
				callbacks = args.callbacks || {},
				isAdmin = monster.util.isAdmin();


			var render = function (restriction) {
				self.outboundRestrictionsEnsureDependencies(function () {
					var template = $(self.getTemplate({
						name: 'edit',
						submodule: 'outboundrestrictions',
						data: {
							restriction: restriction,
							isEdit: !!id,
							isAdmin: isAdmin,
							miscSettings: miscSettings
						}
					}));

					target.empty().append(template);


					var useHeaderButtons = !!miscSettings.callflowButtonsWithinHeader;
					template.find('.action-bar').toggle(isAdmin && !useHeaderButtons);

					// ensure internal delete btn has correct data (even if hidden)
					template.find('#delete_restriction')
						.attr('data-id', id || '')
						.attr('data-name', restriction.name || '');

					// header buttons (dt pattern)
					self.outboundRestrictionsSubmoduleButtons({
						data: { id: id }
					});

					// bind editor events
					self.outboundRestrictionsBindEditEvents({
						template: template,
						isEdit: !!id,
						id: id,
						callbacks: callbacks
					});

					// load temporal rules dropdown if needed
					if (restriction.use_time_restriction) {
						self.loadTemporalRules(template, restriction.temporal_route_id);
					}

					callbacks.after_render && callbacks.after_render();
				});
			};

			if (id) {
				self.callApi({
					resource: 'callflow.get',
					data: {
						accountId: self.accountId,
						callflowId: id
					},
					success: function (data) {
						render(self.parseCallflowToRestriction(data.data));
					},
					error: function () {
						render(self.getDefaultRestriction());
					}
				});
			} else {
				render(self.getDefaultRestriction());
			}
		},

		/* -----------------------------
		 * Temporal dropdown (rules + sets)
		 * ----------------------------- */
		loadTemporalRules: function (template, selectedId) {
			var self = this;

			monster.parallel({
				temporalSets: function (callback) {
					self.callApi({
						resource: 'temporalSet.list',
						data: {
							accountId: self.accountId,
							filters: { paginate: false }
						},
						success: function (data) { callback(null, data.data || []); },
						error: function () { callback(null, []); }
					});
				},
				temporalRules: function (callback) {
					self.callApi({
						resource: 'temporalRule.list',
						data: {
							accountId: self.accountId,
							filters: { paginate: false }
						},
						success: function (data) { callback(null, data.data || []); },
						error: function () { callback(null, []); }
					});
				}
			}, function (err, results) {
				var temporalSets = (results && results.temporalSets) || [];
				var temporalRules = (results && results.temporalRules) || [];
				var select = template.find('#temporal_route_id');

				select.empty();

				// empty option enables chosen placeholder behavior
				select.append('<option value=""></option>');

				var ruleGroup = $('<optgroup>', { label: self.i18n.active().callflows.outbound_restrictions.temporalRulesLabel });
				_.each(temporalRules, function (rule) {
					var option = $('<option>', { value: rule.id, text: rule.name });
					option.attr('data-type', 'rule');
					if (selectedId && rule.id === selectedId) option.attr('selected', 'selected');
					ruleGroup.append(option);
				});
				select.append(ruleGroup);

				var setGroup = $('<optgroup>', { label: self.i18n.active().callflows.outbound_restrictions.temporalSetsLabel });
				_.each(temporalSets, function (set) {
					var option2 = $('<option>', { value: set.id, text: set.name });
					option2.attr('data-type', 'set');
					if (selectedId && set.id === selectedId) option2.attr('selected', 'selected');
					setGroup.append(option2);
				});
				select.append(setGroup);

				// chosen refresh
				try {
					if (select.data('chosen')) {
						select.chosen('destroy');
					}
				} catch (e) { }

				monster.ui.chosen(select, {
					width: '100%',
					placeholder_text_single: self.i18n.active().callflows.outbound_restrictions.selectTemporalRule
				});

				select.trigger('chosen:updated');

				// enable/disable edit button if present
				select.trigger('change');
			});
		},

		/* -----------------------------
		 * Header buttons
		 * ----------------------------- */
		outboundRestrictionsSubmoduleButtons: function (data) {
			var existingItem = true;

			if (!data.data.id) {
				existingItem = false;
			}

			var self = this,
				buttons = $(self.getTemplate({
					name: 'submoduleButtons',
					data: {
						miscSettings: miscSettings,
						existingItem: existingItem,
						hideDelete: !existingItem
					}
				}));

			$('.entity-header-buttons').empty().append(buttons);

			if (!data.data.id) {
				$('.delete', '.entity-header-buttons').addClass('disabled');
			}
		},

		/* -----------------------------
		 * Restore Header buttons
		 * ----------------------------- */
		outboundRestrictionsRestoreHeaderButtons: function (options) {
			var self = this,
				id = options && options.id,
				template = options && options.template;

			// Re-render our submodule buttons (this overwrites whatever TOD put there)
			self.outboundRestrictionsSubmoduleButtons({
				data: { id: id }
			});

			// Re-bind header button clicks to our internal save/delete (safe to rebind)
			if (template) {
				$('.entity-header-buttons #submodule-buttons-container .save')
					.off('click.outboundrestrictions')
					.on('click.outboundrestrictions', function () {
						template.find('#save_restriction').trigger('click');
					});

				$('.entity-header-buttons #submodule-buttons-container .delete')
					.off('click.outboundrestrictions')
					.on('click.outboundrestrictions', function () {
						if ($(this).hasClass('disabled')) { return; }
						template.find('#delete_restriction').trigger('click');
					});
			}
		},

		/* -----------------------------
		 * Bind editor events
		 * ----------------------------- */
		outboundRestrictionsBindEditEvents: function (args) {
			var self = this,
				template = args.template,
				callbacks = args.callbacks || {},
				isEdit = args.isEdit,
				currentId = args.id || '';

			// Header buttons trigger internal buttons so there's 1 save/delete flow
			$('.entity-header-buttons #submodule-buttons-container .save')
				.off('click.outboundrestrictions')
				.on('click.outboundrestrictions', function () {
					template.find('#save_restriction').trigger('click');
				});

			$('.entity-header-buttons #submodule-buttons-container .delete')
				.off('click.outboundrestrictions')
				.on('click.outboundrestrictions', function () {
					if ($(this).hasClass('disabled')) { return; }
					template.find('#delete_restriction').trigger('click');
				});

			/* -------- Match Type dropdown -------- */
			template.find('#match_type').off('change.outboundrestrictions').on('change.outboundrestrictions', function () {
				var matchType = $(this).val();
				if (matchType === 'numbers') {
					template.find('.numbers-section').show();
					template.find('.regex-section').hide();
				} else {
					template.find('.numbers-section').hide();
					template.find('.regex-section').show();
				}
			}).trigger('change');

			/* -------- Action dropdown -------- */
			template.find('#action_type').off('change.outboundrestrictions').on('change.outboundrestrictions', function () {
				var action = $(this).val();

				if (action === 'pin') {
					template.find('.pin-section').show();
				} else {
					template.find('.pin-section').hide();
				}

				if (action === 'allow') {
					template.find('#time-based-section').hide();
					template.find('#use_time_restriction').prop('checked', false);
					template.find('.time-restriction-section').hide();
				} else {
					template.find('#time-based-section').show();
				}
			}).trigger('change');

			/* -------- Numbers textarea: allow digits/+ and separators only -------- */
			template.find('#add_numbers_list').off('input.outboundrestrictions').on('input.outboundrestrictions', function () {
				var v = $(this).val() || '';
				v = v.replace(/[^0-9+\s,]/g, '');
				$(this).val(v);
			});

			/* -------- CSV Upload -------- */
			template.find('#csv_upload').off('change.outboundrestrictions').on('change.outboundrestrictions', function (e) {
				var file = e.target.files[0];
				if (!file) { return; }

				self.parseCSV(file, function (numbers) {
					var currentNumbers = template.find('#add_numbers_list').val() || '';
					var newNumbers = numbers.join(', ');
					var allNumbers = currentNumbers ? (currentNumbers + ', ' + newNumbers) : newNumbers;

					template.find('#add_numbers_list').val(allNumbers);
					template.find('#csv_upload').val('');

					monster.ui.toast({
						type: 'success',
						message: self.i18n.active().callflows.outbound_restrictions.csvUploaded.replace('{{count}}', numbers.length)
					});
				});
			});

			/* -------- Add numbers -------- */
			template.find('#add_numbers').off('click.outboundrestrictions').on('click.outboundrestrictions', function (e) {
				e.preventDefault();

				var numbersToAdd = (template.find('#add_numbers_list').val() || '').trim();
				if (!numbersToAdd) {
					monster.ui.toast({ type: 'warning', message: self.i18n.active().callflows.outbound_restrictions.noNumbersToAdd });
					return;
				}

				var currentNumbers = (template.find('#number_list').val() || '').trim();
				var currentNumbersArray = currentNumbers ? currentNumbers.split(',').map(function (n) { return $.trim(n); }) : [];

				var numbersToAddArray = numbersToAdd.split(/[\s,]+/).map(function (n) { return $.trim(n); });
				numbersToAddArray = _.filter(numbersToAddArray, function (n) {
					return n && (/^\+?\d+$/).test(n) && _.indexOf(currentNumbersArray, n) === -1;
				});

				// remove empty strings and invalid numbers
				currentNumbersArray = _.filter(currentNumbersArray, function (n) {
					return n && (/^\+?\d+$/).test(n) && n !== '';
				});

				var allNumbers = currentNumbersArray.concat(numbersToAddArray);

				template.find('#number_list').val(allNumbers.join(', '));
				template.find('.saved_numbers').empty();

				_.each(allNumbers, function (num) {
					var deleteLink = miscSettings.enableGoogleIcons
						? '<a class="delete-number material-symbols-icon-blocklist-delete" href="javascript:void(0)">clear</a>'
						: '<a class="delete-number icon medium trash" href="javascript:void(0);"></a>';

					var formattedNumber = monster.util.formatPhoneNumber(num);
					var html = $(
						'<div class="number-wrapper" data-number="' + num + '">' +
						formattedNumber +
						'<div class="actions-number pull-right">' +
						deleteLink +
						'</div>' +
						'</div>'
					);

					template.find('.saved_numbers').append(html);
				});

				template.find('#add_numbers_list').val('');
				template.find('.add-number .number-wrapper.placeholder').removeClass('active');

				monster.ui.toast({
					type: 'success',
					message: self.i18n.active().callflows.outbound_restrictions.numbersAdded
				});
			});

			/* -------- Remove number -------- */
			template.off('click.outboundrestrictions', '.saved_numbers .delete-number')
				.on('click.outboundrestrictions', '.saved_numbers .delete-number', function (e) {
					e.preventDefault();

					var numberToRemove = $(this).closest('.number-wrapper').data('number');
					var currentNumbers = (template.find('#number_list').val() || '').trim();
					var numbersArray = currentNumbers ? currentNumbers.split(',').map(function (n) { return $.trim(n); }) : [];

					numbersArray = _.filter(numbersArray, function (n) {
						return String(n) !== String(numberToRemove);
					});

					template.find('#number_list').val(numbersArray.join(', '));
					$(this).closest('.number-wrapper').remove();

					monster.ui.toast({ type: 'success', message: self.i18n.active().callflows.outbound_restrictions.numberRemoved });
				});

			/* -------- Time restriction toggle -------- */
			template.find('#use_time_restriction').off('change.outboundrestrictions').on('change.outboundrestrictions', function () {
				if ($(this).is(':checked')) {
					template.find('.time-restriction-section').show();
					self.loadTemporalRules(template, template.find('#temporal_route_id').val());
				} else {
					template.find('.time-restriction-section').hide();
				}
			}).trigger('change');

			/* -------- Regex helpers -------- */
			template.find('.regex-helper').off('click.outboundrestrictions').on('click.outboundrestrictions', function () {
				template.find('#regex_pattern').val($(this).data('pattern'));
			});

			/* -------- PINS (blacklist-like UI) -------- */
			function getPinsFromHidden() {
				var v = (template.find('#pins_list').val() || '').trim();
				if (!v) { return []; }
				return _.chain(v.split(','))
					.map(function (x) { return $.trim(x); })
					.filter(function (x) { return x; })
					.value();
			}

			function refreshPinsUI(pins) {
				template.find('#pins_list').val(pins.join(', '));
				template.find('.saved-pins').empty();

				_.each(pins, function (p) {
					var deleteLink = miscSettings.enableGoogleIcons
						? '<a class="delete-pin material-symbols-icon-blocklist-delete" href="javascript:void(0)">clear</a>'
						: '<a class="delete-pin icon medium trash" href="javascript:void(0);"></a>';

					var html = $(
						'<div class="number-wrapper" data-pin="' + p + '">' +
						p +
						'<div class="actions-number pull-right">' +
						deleteLink +
						'</div>' +
						'</div>'
					);

					template.find('.saved-pins').append(html);
				});
			}

			// open add pin or numbers input
			template.off('click.outboundrestrictions', '.number-wrapper.placeholder .create-text')
				.on('click.outboundrestrictions', '.number-wrapper.placeholder .create-text', function () {
					$(this).closest('.number-wrapper.placeholder').addClass('active');
					template.find('#pin_value').val('').focus();
				});

			template.find('#cancel_pin').off('click.outboundrestrictions').on('click.outboundrestrictions', function (e) {
				e.preventDefault();
				template.find('.add-pin .number-wrapper.placeholder').removeClass('active');
				template.find('#pin_value').val('');
			});

			template.find('#cancel_number').off('click.outboundrestrictions').on('click.outboundrestrictions', function (e) {
				e.preventDefault();
				template.find('.add-number .number-wrapper.placeholder').removeClass('active');
				template.find('#add_numbers_list').val('');
			});

			// digits only + max 6
			template.find('#pin_value').off('input.outboundrestrictions').on('input.outboundrestrictions', function () {
				var v = $(this).val() || '';
				v = v.replace(/\D/g, '').slice(0, 6);
				$(this).val(v);
			});

			template.find('#add_pin_value').off('click.outboundrestrictions').on('click.outboundrestrictions', function (e) {
				e.preventDefault();

				var pin = (template.find('#pin_value').val() || '').trim();
				if (!pin) { return; }

				var pins = getPinsFromHidden();

				if (pins.length >= 10) {
					monster.ui.toast({ type: 'warning', message: self.i18n.active().callflows.outbound_restrictions.maxPinsReached });
					return;
				}

				if (!(/^\d{1,6}$/).test(pin)) {
					monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.pinsRequired });
					return;
				}

				if (_.indexOf(pins, pin) >= 0) {
					template.find('#pin_value').val('');
					return;
				}

				pins.push(pin);
				refreshPinsUI(pins);
				template.find('.add-pin .number-wrapper.placeholder').removeClass('active');
				template.find('#pin_value').val('').focus();
			});

			template.off('click.outboundrestrictions', '.saved-pins .delete-pin')
				.on('click.outboundrestrictions', '.saved-pins .delete-pin', function (e) {
					e.preventDefault();

					var pinToRemove = $(this).closest('.number-wrapper').data('pin');
					var pins = getPinsFromHidden();
					pins = _.filter(pins, function (p) { return String(p) !== String(pinToRemove); });

					refreshPinsUI(pins);
				});

			/* -------- Temporal create/edit helpers (optional buttons) -------- */
			template.find('#temporal_route_id').off('change.outboundrestrictions').on('change.outboundrestrictions', function () {
				var has = !!$(this).val();
				template.find('#edit_temporal_route').prop('disabled', !has);
			}).trigger('change');

			function openTemporalPopup(type, id, onSaved) {
				var popup,
					popupHtml = $('<div class="inline_popup callflows-port"><div class="main_content inline_content"/></div>'),
					pubName = (type === 'set') ? 'callflows.temporalset.edit' : 'callflows.timeofday.edit';
				var typeName = (type === 'set') ? 'Time of Day Set' : 'Time of Day Rule';
				var typeWidth = (type === 'set') ? '850px' : '850px';

				if (miscSettings.callflowButtonsWithinHeader) {
					miscSettings.popupEdit = true;
				}

				monster.pub(pubName, {
					data: id ? { id: id } : {},
					parent: popupHtml,
					target: $('.inline_content', popupHtml),
					callbacks: {
						save_success: function (resp) {
							self.outboundRestrictionsRestoreHeaderButtons({ id: currentId, template: template });
							if (popup) { popup.dialog('close'); }
							onSaved && onSaved(resp);
						},
						delete_success: function () {
							self.outboundRestrictionsRestoreHeaderButtons({ id: currentId, template: template });
							if (popup) { popup.dialog('close'); }
							onSaved && onSaved({ data: {} });
						},
						after_render: function () {
							popup = monster.ui.dialog(popupHtml, {
								title: (id ? 'Edit ' + typeName : 'Create ' + typeName),
								width: typeWidth,
							});
							self.outboundRestrictionsRestoreHeaderButtons({ id: currentId, template: template });
							// Also restore on close (extra safety)
							popup.on('dialogclose', function () {
								self.outboundRestrictionsRestoreHeaderButtons({ id: currentId, template: template });
							});
						}
					}
				});

			}

			template.find('#create_temporal_rule').off('click.outboundrestrictions').on('click.outboundrestrictions', function () {
				openTemporalPopup('rule', null, function (data) {

					if (data && data.id) {
						self.loadTemporalRules(template, data.id);
						template.find('#temporal_route_id').val(data.id).trigger('chosen:updated');
						template.find('#edit_temporal_route').prop('disabled', false);
					}
				});
			});

			template.find('#create_temporal_set').off('click.outboundrestrictions').on('click.outboundrestrictions', function () {
				openTemporalPopup('set', null, function (data) {
					if (data && data.id) {
						self.loadTemporalRules(template, data.id);
						template.find('#temporal_route_id').val(data.id).trigger('chosen:updated');
						template.find('#edit_temporal_route').prop('disabled', false);
					}
				});
			});

			template.find('#edit_temporal_route').off('click.outboundrestrictions').on('click.outboundrestrictions', function () {
				var $sel = template.find('#temporal_route_id'),
					id = $sel.val();

				if (!id) { return; }

				var type = $sel.find('option:selected').attr('data-type') || 'rule';
				openTemporalPopup(type, id, function () {
					self.loadTemporalRules(template, id);
				});
			});

			/* -------- SAVE / DELETE internal buttons -------- */
			template.find('#save_restriction').off('click.outboundrestrictions').on('click.outboundrestrictions', function () {
				if (!self.validateForm(template)) { return; }

				var restrictionData = self.getFormData(template);

				if (isEdit && currentId) {
					restrictionData.id = currentId;
				}

				self.saveRestriction(restrictionData, isEdit, function (savedCallflow) {
					if (!callflow) { return; }
					monster.ui.toast({
						type: 'success',
						message: isEdit
							? self.i18n.active().callflows.outbound_restrictions.updateSuccess
							: self.i18n.active().callflows.outbound_restrictions.createSuccess
					});

					callbacks.save_success && callbacks.save_success(savedCallflow);
				});
			});

			template.find('#delete_restriction').off('click.outboundrestrictions').on('click.outboundrestrictions', function (e) {
				e.preventDefault();

				var restrictionId = $(this).data('id');
				if (!restrictionId) { return; }

				monster.ui.confirm(
					self.getTemplate({
						name: '!' + self.i18n.active().callflows.outbound_restrictions.confirmDelete,
						data: { name: $(this).data('name') }
					}),
					function () {
						self.deleteRestriction(restrictionId, function () {
							monster.ui.toast({
								type: 'success',
								message: self.i18n.active().callflows.outbound_restrictions.deleteSuccess
							});
							callbacks.delete_success && callbacks.delete_success({ id: restrictionId });
						});
					}
				);
			});
		},

		/* -----------------------------
		 * Dependency prep
		 * ----------------------------- */
		outboundRestrictionsEnsureDependencies: function (callback) {
			var self = this;

			monster.parallel({
				noMatch: function (cb) {
					self.callApi({
						resource: 'callflow.list',
						data: {
							accountId: self.accountId,
							filters: {
								'filter_array_intersect_any_numbers': ['no_match']
							}
						},
						success: function (data) {
							noMatchCallflowId = _.get(data, 'data[0].id', '');
							cb(null);
						},
						error: function () {
							noMatchCallflowId = '';
							cb(null);
						}
					});
				},
				pinMedia: function (cb) {
					self.callApi({
						resource: 'media.list',
						data: {
							accountId: self.accountId,
							filters: { 'filter_type': 'callRestrictionPinPrompt' }
						},
						success: function (data) {
							var id = _.get(data, 'data[0].id');
							if (id) {
								pinMediaId = id;
								return cb(null);
							}

							self.callApi({
								resource: 'media.create',
								data: {
									accountId: self.accountId,
									data: {
										streamable: true,
										name: 'Call Restriction - PIN Prompt',
										media_source: 'tts',
										tts: { text: 'Please enter your PIN.' },
										type: 'callRestrictionPinPrompt'
									}
								},
								success: function (d) { pinMediaId = _.get(d, 'data.id', ''); cb(null); },
								error: function () { pinMediaId = ''; cb(null); }
							});
						},
						error: function () { pinMediaId = ''; cb(null); }
					});
				},
				blockedMedia: function (cb) {
					self.callApi({
						resource: 'media.list',
						data: {
							accountId: self.accountId,
							filters: { 'filter_type': 'callRestrictionBlocked' }
						},
						success: function (data) {
							var id = _.get(data, 'data[0].id');
							if (id) {
								blockedMediaId = id;
								return cb(null);
							}

							self.callApi({
								resource: 'media.create',
								data: {
									accountId: self.accountId,
									data: {
										streamable: true,
										name: 'Call Restriction - Blocked Announcement',
										media_source: 'tts',
										tts: { text: 'The number you have dialed is not allowed.' },
										type: 'callRestrictionBlocked'
									}
								},
								success: function (d) { blockedMediaId = _.get(d, 'data.id', ''); cb(null); },
								error: function () { blockedMediaId = ''; cb(null); }
							});
						},
						error: function () { blockedMediaId = ''; cb(null); }
					});
				}
			}, function () {
				if (!pinMediaId) {
					menuId = '';
					callback && callback();
					return;
				}
				self.callApi({
					resource: 'menu.list',
					data: {
						accountId: self.accountId,
						filters: { 'filter_type': 'callRestriction' }
					},
					success: function (data) {
						var id = _.get(data, 'data[0].id');
						if (id) {
							menuId = id;
							callback && callback();
							return;
						}

						self.callApi({
							resource: 'menu.create',
							data: {
								accountId: self.accountId,
								data: {
									name: 'Call Restriction Menu',
									type: 'callRestriction',
									allow_record_from_offnet: false,
									branch_extension: false,
									hunt: false,
									interdigit_timeout: 2000,
									max_extension_length: "6",
									retries: 5,
									suppress_media: false,
									timeout: 2000,
									media: {
										exit_media: true,
										greeting: pinMediaId,
										invalid_media: true,
										transfer_media: false
									}
								}
							},
							success: function (d) {
								menuId = _.get(d, 'data.id', '');
								callback && callback();
							},
							error: function () {
								menuId = '';
								callback && callback();
							}
						});
					},
					error: function () {
						menuId = '';
						callback && callback();
					}
				});
			});
		},

		/* -----------------------------
		 * Default restriction model
		 * ----------------------------- */
		getDefaultRestriction: function () {
			return {
				id: '',
				name: '',
				match_type: 'numbers',
				numbers: [],
				regex: '',
				use_time_restriction: false,
				temporal_route_id: '',
				action: 'block',
				pins: []
			};
		},

		/* -----------------------------
		 * Form helpers (used by Save)
		 * ----------------------------- */
		validateForm: function (template) {
			var self = this;

			var name = (template.find('#restriction_name').val() || '').trim();
			if (!name) {
				monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.nameRequired });
				return false;
			}

			var matchType = template.find('#match_type').val();

			if (matchType === 'numbers') {
				var numbers = (template.find('#number_list').val() || '').trim();
				if (!numbers) {
					monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.numbersRequired });
					return false;
				}
			} else {
				var regex = (template.find('#regex_pattern').val() || '').trim();
				if (!regex) {
					monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.regexRequired });
					return false;
				}
			}

			if (template.find('#use_time_restriction').is(':checked')) {
				var temporalRouteId = template.find('#temporal_route_id').val();
				if (!temporalRouteId) {
					monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.temporalRuleRequired });
					return false;
				}
			}

			var action = template.find('#action_type').val();
			if (action === 'pin') {
				var pinsStr = (template.find('#pins_list').val() || '').trim();
				if (!pinsStr) {
					monster.ui.toast({ type: 'error', message: self.i18n.active().callflows.outbound_restrictions.validation.pinsRequired });
					return false;
				}
			}

			return true;
		},

		getFormData: function (template) {
			var matchType = template.find('#match_type').val(),
				action = template.find('#action_type').val(),
				data = {
					name: (template.find('#restriction_name').val() || '').trim(),
					match_type: matchType,
					use_time_restriction: template.find('#use_time_restriction').is(':checked'),
					action: action
				};

			if (matchType === 'numbers') {
				var numbersStr = (template.find('#number_list').val() || '').trim();
				data.numbers = numbersStr ? numbersStr.split(',').map(function (n) { return $.trim(n); }).filter(Boolean) : [];
			} else {
				data.regex = (template.find('#regex_pattern').val() || '').trim();
			}

			if (data.use_time_restriction) {
				data.temporal_route_id = template.find('#temporal_route_id').val();
			}

			if (action === 'pin') {
				var pinsStr = (template.find('#pins_list').val() || '').trim();
				data.pins = pinsStr ? pinsStr.split(',').map(function (p) { return $.trim(p); }).filter(Boolean) : [];
			}

			return data;
		},

		parseCSV: function (file, callback) {
			var reader = new FileReader();

			reader.onload = function (e) {
				var content = e.target.result || '';
				var lines = content.split('\n');
				var numbers = [];

				_.each(lines, function (line) {
					var cols = String(line || '').split(',');
					_.each(cols, function (col) {
						var num = String(col || '').replace(/[^\d+]/g, '').trim();
						if (num && /^\+?\d+$/.test(num)) {
							numbers.push(num);
						}
					});
				});

				callback && callback(numbers);
			};

			reader.readAsText(file);
		},

		/* -----------------------------
		 * CRUD (Callflows)
		 * ----------------------------- */
		saveRestriction: function (restrictionData, isEdit, callback) {
			var self = this;

			self.buildCallflowFromRestriction(restrictionData, function (callflow) {
				if (!noMatchCallflowId && (restrictionData.action === 'pin' || restrictionData.action === 'allow')) {
					monster.ui.toast({ type: 'error', message: 'Missing no_match callflow. Please ensure the no_match callflow exists.' });
					return callback && callback(null);
				}

				if (restrictionData.action === 'pin' && !menuId) {
					monster.ui.toast({ type: 'error', message: 'PIN menu is not ready yet. Please try again in a moment.' });
					return callback && callback(null);
				}

				if (isEdit && restrictionData.id) {
					callflow.id = restrictionData.id;

					self.callApi({
						resource: 'callflow.update',
						data: {
							accountId: self.accountId,
							callflowId: restrictionData.id,
							data: callflow
						},
						success: function (data) {
							callback && callback(data.data);
						},
						error: function () {
							monster.ui.toast({
								type: 'error',
								message: self.i18n.active().callflows.outbound_restrictions.errors.updateFailed
							});
						}
					});
				} else {
					self.callApi({
						resource: 'callflow.create',
						data: {
							accountId: self.accountId,
							data: callflow
						},
						success: function (data) {
							callback && callback(data.data);
						},
						error: function () {
							monster.ui.toast({
								type: 'error',
								message: self.i18n.active().callflows.outbound_restrictions.errors.createFailed
							});
						}
					});
				}
			});
		},

		deleteRestriction: function (restrictionId, callback) {
			var self = this;

			self.callApi({
				resource: 'callflow.delete',
				data: {
					accountId: self.accountId,
					callflowId: restrictionId
				},
				success: function () {
					callback && callback();
				},
				error: function () {
					monster.ui.toast({
						type: 'error',
						message: self.i18n.active().callflows.outbound_restrictions.errors.deleteFailed
					});
				}
			});
		},

		/* -----------------------------
		 * Callflow build/parse
		 * ----------------------------- */
		buildCallflowFromRestriction: function (restriction, callback) {
			var self = this;

			if (restriction.action === 'block') {
				var blockFlow = {
					module: 'response',
					data: {
						code: 401,
						message: 'Unauthorized',
						media: blockedMediaId
					},
					children: {}
				};

				self.finalizeCallflow(restriction, blockFlow, callback);
			}
			else if (restriction.action === 'pin') {
				var pinFlowChildren = {};

				_.each(restriction.pins || [], function (pin) {
					pinFlowChildren[pin] = {
						module: 'callflow',
						data: { id: noMatchCallflowId },
						children: {}
					};
				});

				var pinFlow = {
					module: 'menu',
					data: { id: menuId },
					children: pinFlowChildren
				};

				self.finalizeCallflow(restriction, pinFlow, callback);
			}
			else { // allow
				var allowFlow = {
					module: 'callflow',
					data: { id: noMatchCallflowId },
					children: {}
				};

				self.finalizeCallflow(restriction, allowFlow, callback);
			}
		},

		finalizeCallflow: function (restriction, flow, callback) {
			var callflow = {
				name: restriction.name,
				numbers: [],
				patterns: [],
				flow: flow,
				type: 'callRestriction'
			};

			if (restriction.match_type === 'numbers') {
				callflow.numbers = restriction.numbers || [];
			} else {
				callflow.patterns = [restriction.regex];
			}

			// ES5-safe temporal children (no computed key syntax)
			if (restriction.use_time_restriction && restriction.temporal_route_id) {
				var children = {};
				children[restriction.temporal_route_id] = flow;
				children['_'] = {
					module: 'callflow',
					data: { id: noMatchCallflowId },
					children: {}
				};

				callflow.flow = {
					module: 'temporal_route',
					data: { rules: [restriction.temporal_route_id] },
					children: children
				};
			}

			callback && callback(callflow);
		},

		parseCallflowToRestriction: function (callflow) {
			var restriction = this.getDefaultRestriction();

			restriction.id = callflow.id;
			restriction.name = callflow.name;

			if (callflow.patterns && callflow.patterns.length > 0) {
				restriction.match_type = 'regex';
				restriction.regex = callflow.patterns[0];
			} else {
				restriction.match_type = 'numbers';
				restriction.numbers = callflow.numbers || [];
			}

			var flow = callflow.flow;

			if (flow && flow.module === 'temporal_route') {
				restriction.use_time_restriction = true;
				restriction.temporal_route_id = (flow.data && flow.data.rules) ? flow.data.rules[0] : '';

				if (flow.children && restriction.temporal_route_id && flow.children[restriction.temporal_route_id]) {
					flow = flow.children[restriction.temporal_route_id];
				}
			}

			if (flow && flow.module === 'menu') {
				restriction.action = 'pin';
				restriction.pins = _.keys(flow.children || {}).filter(function (k) { return k !== '_'; });
			} else if (!restriction.use_time_restriction && flow && flow.module === 'callflow') {
				restriction.action = 'allow';
			} else {
				restriction.action = 'block';
			}

			return restriction;
		}
	};

	return app;
});
